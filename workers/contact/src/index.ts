/**
 * お問い合わせフォームの受付（POST /api/contact）
 * Turnstile を検証し、運営者へメールを送る。内容は保存せず、ログにも出さない
 */
import { CONTACT_CATEGORIES, validateContact, type ContactInput } from '../../../src/domain/contact';

const PATH = '/api/contact';
const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const SITEVERIFY_TIMEOUT_MS = 10_000;
const MAX_BODY_BYTES = 32 * 1024;
const MAX_TOKEN_LENGTH = 2048;
const FROM = { email: 'contact@searoute.info', name: 'おでかけ航路マップ' };

type EmailMessage = { to: string; from: { email: string; name: string }; replyTo?: string; subject: string; text: string };

export interface Env {
    /** Secret */
    TURNSTILE_SECRET: string;
    /** Secret（運営者の受信先。Cloudflare で検証済みのアドレス） */
    CONTACT_TO: string;
    ALLOWED_ORIGIN: string;
    TURNSTILE_HOSTNAME: string;
    /** ローカルのテストキーは action を返さないので空にし、そのときだけ確認を省く */
    TURNSTILE_ACTION: string;
    EMAIL: { send(message: EmailMessage): Promise<unknown> };
    RATE_LIMITER: { limit(options: { key: string }): Promise<{ success: boolean }> };
}

function fail(status: number, error: string): Response {
    return Response.json({ ok: false, error }, { status, headers: { 'Cache-Control': 'no-store' } });
}

function succeed(): Response {
    return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
}

/** 上限まで読む。超えたら読むのをやめて null（Content-Length は当てにしない） */
async function readLimitedText(request: Request): Promise<string | null> {
    if (!request.body) return '';
    const reader = request.body.getReader();
    const decoder = new TextDecoder();
    let size = 0;
    let text = '';
    for (;;) {
        const { done, value } = await reader.read();
        if (done) return text + decoder.decode();
        size += value.byteLength;
        if (size > MAX_BODY_BYTES) {
            await reader.cancel();
            return null;
        }
        text += decoder.decode(value, { stream: true });
    }
}

function parseObject(text: string): Record<string, unknown> | null {
    try {
        const value: unknown = JSON.parse(text);
        return typeof value === 'object' && value !== null ? value as Record<string, unknown> : null;
    } catch {
        return null;
    }
}

async function verifyTurnstile(token: string, ip: string | null, env: Env, fetchImpl: typeof fetch): Promise<'ok' | 'rejected' | 'unavailable'> {
    try {
        const response = await fetchImpl(SITEVERIFY_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ secret: env.TURNSTILE_SECRET, response: token, ...(ip ? { remoteip: ip } : {}) }),
            signal: AbortSignal.timeout(SITEVERIFY_TIMEOUT_MS),
        });
        if (!response.ok) return 'unavailable';
        const result = await response.json() as { success?: unknown; hostname?: unknown; action?: unknown };
        const passed = result.success === true
            && result.hostname === env.TURNSTILE_HOSTNAME
            && (env.TURNSTILE_ACTION === '' || result.action === env.TURNSTILE_ACTION);
        return passed ? 'ok' : 'rejected';
    } catch {
        return 'unavailable';
    }
}

function buildEmail(input: ContactInput, to: string): EmailMessage {
    const label = CONTACT_CATEGORIES.find(({ value }) => value === input.category)?.label ?? '';
    return {
        to,
        from: FROM,
        ...(input.email ? { replyTo: input.email } : {}),
        subject: `[おでかけ航路マップ] ${label}`,
        text: [
            `種別: ${label}`,
            `メール: ${input.email || '（なし）'}`,
            `対象ページ: ${input.pageUrl || '（なし）'}`,
            '',
            input.message,
        ].join('\n'),
    };
}

export async function handleContact(request: Request, env: Env, fetchImpl: typeof fetch): Promise<Response> {
    if (new URL(request.url).pathname !== PATH) return fail(404, 'not_found');
    if (request.method !== 'POST') return fail(405, 'method_not_allowed');
    if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return fail(415, 'unsupported_media_type');
    if (request.headers.get('Origin') !== env.ALLOWED_ORIGIN) return fail(403, 'forbidden');

    const ip = request.headers.get('CF-Connecting-IP');
    if (!(await env.RATE_LIMITER.limit({ key: ip ?? 'unknown' })).success) return fail(429, 'rate_limited');

    const text = await readLimitedText(request);
    if (text === null) return fail(413, 'too_large');
    const payload = parseObject(text);
    if (!payload) return fail(400, 'invalid_input');
    const validation = validateContact(payload);
    if (!validation.ok) return fail(400, 'invalid_input');
    // ハニーポット（画面に見えない欄）への入力は、ボットに気付かれないよう成功を返して捨てる
    if (payload.website) return succeed();

    const { token } = payload;
    if (typeof token !== 'string' || token === '' || token.length > MAX_TOKEN_LENGTH) return fail(400, 'verification_failed');
    const verification = await verifyTurnstile(token, ip, env, fetchImpl);
    if (verification === 'unavailable') return fail(503, 'verification_unavailable');
    if (verification === 'rejected') return fail(400, 'verification_failed');

    try {
        await env.EMAIL.send(buildEmail(validation.value, env.CONTACT_TO));
    } catch (error) {
        // メッセージには宛先などが入り得るので、エラーコードだけを残す
        console.error('send_failed', (error as { code?: string }).code ?? 'unknown');
        return fail(502, 'send_failed');
    }
    return succeed();
}

export default {
    fetch: (request: Request, env: Env) => handleContact(request, env, (input, init) => fetch(input, init)),
};
