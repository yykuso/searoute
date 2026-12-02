// @vitest-environment jsdom
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sendContact } from '../../src/adapters/contact/contactApi';
import { getTurnstileSiteKey } from '../../src/config/contactForm';
import { ContactPage } from '../../src/presentation/infoPages/ContactPage';
import { bindContactForm } from '../../src/presentation/infoPages/contactFormBinding';

const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const submit = () => get<HTMLFormElement>('contact-form').dispatchEvent(new Event('submit', { cancelable: true }));
const statusText = () => get('contact-status').textContent;

function setup() {
    const widget = { getToken: vi.fn(() => 'token'), reset: vi.fn() };
    const send = vi.fn(async (_payload: any): Promise<any> => 'ok');
    return { widget, send, services: { siteKey: 'key' as string | null, createWidget: vi.fn(async () => widget), send } };
}

beforeEach(() => {
    document.body.innerHTML = renderToString(<ContactPage />);
    get<HTMLTextAreaElement>('contact-message').value = '本文';
});

describe('bindContactForm', () => {
    it('成功したときだけ完了を表示し、フォームを隠す', async () => {
        const { send, services } = setup();
        expect(get<HTMLButtonElement>('contact-submit').disabled).toBe(true);
        await bindContactForm(services);
        expect(submit()).toBe(false);
        await vi.waitFor(() => expect(statusText()).toContain('送信しました'));
        expect(send).toHaveBeenCalledWith({ category: 'data', message: '本文', email: '', pageUrl: '', website: '', token: 'token' });
        expect(get('contact-form').hidden).toBe(true);
    });

    it('連打しても 1 回だけ送る', async () => {
        const { send, services } = setup();
        send.mockReturnValue(new Promise(() => {}));
        await bindContactForm(services);
        submit();
        submit();
        expect(send).toHaveBeenCalledTimes(1);
        expect(get<HTMLButtonElement>('contact-submit').disabled).toBe(true);
    });

    it.each(['failed', 'rate_limited', 'verification_failed'])('%s なら入力を残し、再送できる', async (result) => {
        const { widget, send, services } = setup();
        send.mockResolvedValueOnce(result);
        await bindContactForm(services);
        submit();
        await vi.waitFor(() => expect(widget.reset).toHaveBeenCalled());
        expect(get<HTMLTextAreaElement>('contact-message').value).toBe('本文');
        expect(get('contact-fallback').hidden).toBe(false);
        submit();
        await vi.waitFor(() => expect(statusText()).toContain('送信しました'));
    });

    it('入力の不備や Turnstile の未完了では送らない', async () => {
        const { widget, send, services } = setup();
        await bindContactForm(services);
        get<HTMLInputElement>('contact-email').value = 'x';
        submit();
        expect(statusText()).toContain('メールアドレス');
        expect(document.activeElement).toBe(get('contact-email'));
        get<HTMLInputElement>('contact-email').value = '';
        widget.getToken.mockReturnValue('');
        submit();
        expect(statusText()).toContain('確認が終わってから');
        expect(send).not.toHaveBeenCalled();
    });

    it('Turnstile を読み込めなければ Twitter を案内する', async () => {
        const { services } = setup();
        services.createWidget.mockRejectedValue(new Error('x'));
        await bindContactForm(services);
        expect(get<HTMLButtonElement>('contact-submit').disabled).toBe(true);
        expect(get('contact-fallback').hidden).toBe(false);
        expect(get('contact-fallback').textContent).toContain('Twitter');
    });

    it('送信できないホストでは正規のページを案内し、Turnstile を読み込まない', async () => {
        const { services } = setup();
        services.siteKey = null;
        await bindContactForm(services);
        expect(get('contact-form').hidden).toBe(true);
        expect(get('contact-unavailable').hidden).toBe(false);
        expect(services.createWidget).not.toHaveBeenCalled();
    });
});

describe('getTurnstileSiteKey', () => {
    it('本番とローカルだけキーを返す', () => {
        expect(getTurnstileSiteKey('searoute.info')).toMatch(/^0x4/);
        expect(getTurnstileSiteKey('127.0.0.1')).toMatch(/^1x0/);
        expect(getTurnstileSiteKey('develop.searoute.pages.dev')).toBeNull();
        expect(getTurnstileSiteKey('constructor')).toBeNull();
    });
});

describe('sendContact', () => {
    const payload = { category: 'data' as const, message: 'x', email: '', pageUrl: '', website: '', token: 't' };
    it.each([
        ['ok', async () => Response.json({ ok: true })],
        ['rate_limited', async () => new Response('x', { status: 429 })],
        ['verification_failed', async () => Response.json({ ok: false, error: 'verification_failed' }, { status: 400 })],
        ['failed', async () => Response.json({ ok: false, error: 'send_failed' }, { status: 502 })],
        ['failed', async () => new Response('<html>', { status: 200 })],
        ['failed', async () => { throw new Error('net'); }],
    ])('%s', async (expected, impl) => {
        expect(await sendContact(payload, impl as typeof fetch)).toBe(expected);
    });
});
