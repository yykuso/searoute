/** Turnstile（Cloudflare のボット対策）の読み込みと表示 */
import { TURNSTILE_ACTION } from '../../config/contactForm';

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const LOAD_TIMEOUT_MS = 15_000;

type TurnstileApi = {
    render(container: HTMLElement, options: Record<string, unknown>): string | undefined;
    getResponse(widgetId: string): string | undefined;
    reset(widgetId: string): void;
};

export type TurnstileWidget = { getToken(): string; reset(): void };

function loadApi(documentRef: Document): Promise<TurnstileApi> {
    return new Promise((resolve, reject) => {
        const script = documentRef.createElement('script');
        const timer = setTimeout(() => reject(new Error('turnstile timeout')), LOAD_TIMEOUT_MS);
        script.src = SCRIPT_URL;
        script.async = true;
        script.addEventListener('load', () => {
            clearTimeout(timer);
            const api = (documentRef.defaultView as (Window & { turnstile?: TurnstileApi }) | null)?.turnstile;
            if (api) resolve(api);
            else reject(new Error('turnstile unavailable'));
        });
        script.addEventListener('error', () => {
            clearTimeout(timer);
            reject(new Error('turnstile load failed'));
        });
        documentRef.head.append(script);
    });
}

export async function createTurnstileWidget(container: HTMLElement, siteKey: string, documentRef: Document = document): Promise<TurnstileWidget> {
    const api = await loadApi(documentRef);
    const widgetId = api.render(container, { sitekey: siteKey, action: TURNSTILE_ACTION, language: 'ja', size: 'flexible' });
    if (!widgetId) throw new Error('turnstile render failed');
    return {
        getToken: () => api.getResponse(widgetId) ?? '',
        reset: () => api.reset(widgetId),
    };
}
