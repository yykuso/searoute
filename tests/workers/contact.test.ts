import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleContact, type Env } from '../../workers/contact/src/index';

const body = { category: 'data', message: '本文です', email: 'user@example.com', pageUrl: 'https://searoute.info/port/', website: '', token: 'token' };

function setup(siteverify: unknown = { success: true, hostname: 'searoute.info', action: 'contact' }) {
    const env = {
        TURNSTILE_SECRET: 'secret',
        CONTACT_TO: 'owner@example.com',
        ALLOWED_ORIGIN: 'https://searoute.info',
        TURNSTILE_HOSTNAME: 'searoute.info',
        TURNSTILE_ACTION: 'contact',
        EMAIL: { send: vi.fn(async (_message: any): Promise<unknown> => ({ messageId: 'id' })) },
        RATE_LIMITER: { limit: vi.fn(async (_options: { key: string }) => ({ success: true })) },
    } satisfies Env;
    const fetchImpl = vi.fn(async (_url: any, _init?: any) => Response.json(siteverify));
    return { env, fetchImpl };
}

// Node の Request は Origin を設定できるが、ブラウザ実装に左右されないようヘッダーは Headers で渡す
function post(payload: unknown = body, headers: Record<string, string> = {}) {
    return new Request('https://searoute.info/api/contact', {
        method: 'POST',
        body: typeof payload === 'string' ? payload : JSON.stringify(payload),
        headers: { 'Content-Type': 'application/json', Origin: 'https://searoute.info', 'CF-Connecting-IP': '192.0.2.1', ...headers },
    });
}

afterEach(() => {
    vi.restoreAllMocks();
});

describe('お問い合わせ Worker', () => {
    it('検証を通ったら固定の宛先へテキストメールを送る', async () => {
        const { env, fetchImpl } = setup();
        const response = await handleContact(post({ ...body, to: 'evil@example.com' }), env, fetchImpl);
        expect([response.status, await response.json()]).toEqual([200, { ok: true }]);
        const sent = env.EMAIL.send.mock.calls[0][0];
        expect(sent).toMatchObject({
            to: 'owner@example.com',
            from: { email: 'contact@searoute.info' },
            replyTo: 'user@example.com',
            subject: '[おでかけ航路マップ] データの追加・修正',
        });
        expect(sent.text).toContain('本文です');
        expect(sent.html).toBeUndefined();
        expect(env.RATE_LIMITER.limit).toHaveBeenCalledWith({ key: '192.0.2.1' });
        expect(JSON.parse(fetchImpl.mock.calls[0][1].body)).toEqual({ secret: 'secret', response: 'token', remoteip: '192.0.2.1' });
    });

    it('メールが空なら Reply-To を付けない', async () => {
        const { env, fetchImpl } = setup();
        await handleContact(post({ ...body, email: '' }), env, fetchImpl);
        expect(env.EMAIL.send.mock.calls[0][0]).not.toHaveProperty('replyTo');
    });

    it.each([
        ['GET', 405, () => new Request('https://searoute.info/api/contact')],
        ['別のパス', 404, () => new Request('https://searoute.info/api/contact/x', { method: 'POST' })],
        ['JSON 以外', 415, () => post(body, { 'Content-Type': 'text/plain' })],
        ['別の Origin', 403, () => post(body, { Origin: 'https://evil.test' })],
        ['大きすぎる本文', 413, () => post('あ'.repeat(11000))],
        ['壊れた JSON', 400, () => post('{')],
        ['null', 400, () => post('null')],
        ['本文なし', 400, () => post({ ...body, message: '' })],
        ['ヘッダー注入', 400, () => post({ ...body, email: 'a@example.com\r\nBcc: b@example.com' })],
        ['トークンなし', 400, () => post({ ...body, token: '' })],
        ['長すぎるトークン', 400, () => post({ ...body, token: 'x'.repeat(2049) })],
    ])('%s は %i を返し、送信しない', async (_name, status, createRequest) => {
        const { env, fetchImpl } = setup();
        expect((await handleContact(createRequest(), env, fetchImpl)).status).toBe(status);
        expect(env.EMAIL.send).not.toHaveBeenCalled();
        expect(fetchImpl).not.toHaveBeenCalled();
    });

    it('Origin が無ければ拒否する', async () => {
        const { env, fetchImpl } = setup();
        const request = post();
        request.headers.delete('Origin');
        expect((await handleContact(request, env, fetchImpl)).status).toBe(403);
    });

    it('設定を渡していないプレビューでは、どの Origin からも受け付けない', async () => {
        const { fetchImpl } = setup();
        const request = post();
        expect((await handleContact(request, {} as Env, fetchImpl)).status).toBe(403);
        request.headers.delete('Origin');
        expect((await handleContact(request, {} as Env, fetchImpl)).status).toBe(403);
        expect(fetchImpl).not.toHaveBeenCalled();
    });

    it('制限を超えたら 429', async () => {
        const { env, fetchImpl } = setup();
        env.RATE_LIMITER.limit.mockResolvedValue({ success: false });
        expect((await handleContact(post(), env, fetchImpl)).status).toBe(429);
        expect(fetchImpl).not.toHaveBeenCalled();
    });

    it('ハニーポットに入力があれば送らずに成功を返す', async () => {
        const { env, fetchImpl } = setup();
        expect((await handleContact(post({ ...body, website: 'x' }), env, fetchImpl)).status).toBe(200);
        expect(env.EMAIL.send).not.toHaveBeenCalled();
    });

    it.each([
        { success: false },
        { success: 'true', hostname: 'searoute.info', action: 'contact' },
        { success: true, hostname: 'evil.test', action: 'contact' },
        { success: true, hostname: 'searoute.info', action: 'x' },
        { success: true, hostname: 'searoute.info' },
    ])('Turnstile の検証に失敗したら 400 %#', async (result) => {
        const { env, fetchImpl } = setup(result);
        expect((await handleContact(post(), env, fetchImpl)).status).toBe(400);
        expect(env.EMAIL.send).not.toHaveBeenCalled();
    });

    it.each([
        async () => { throw new Error('net'); },
        async () => new Response('x', { status: 500 }),
        async () => new Response('html'),
    ])('Siteverify を確認できなければ 503 %#', async (impl) => {
        const { env } = setup();
        expect((await handleContact(post(), env, impl as typeof fetch)).status).toBe(503);
        expect(env.EMAIL.send).not.toHaveBeenCalled();
    });

    it('送信に失敗したら 502 を返し、入力内容をログに出さない', async () => {
        const { env, fetchImpl } = setup();
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        env.EMAIL.send.mockRejectedValue(Object.assign(new Error('本文です user@example.com'), { code: 'E_DELIVERY_FAILED' }));
        const response = await handleContact(post(), env, fetchImpl);
        expect([response.status, await response.json()]).toEqual([502, { ok: false, error: 'send_failed' }]);
        expect(log.mock.calls).toEqual([['send_failed', 'E_DELIVERY_FAILED']]);
    });
});
