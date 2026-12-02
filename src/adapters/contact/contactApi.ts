/** お問い合わせの送信（workers/contact が受け付ける） */
import { CONTACT_API_PATH } from '../../config/contactForm';
import type { ContactInput } from '../../domain/contact';

const TIMEOUT_MS = 30_000;

export type ContactResult = 'ok' | 'rate_limited' | 'verification_failed' | 'failed';

export async function sendContact(payload: ContactInput & { website: string; token: string }, fetchImpl: typeof fetch = fetch): Promise<ContactResult> {
    try {
        const response = await fetchImpl(CONTACT_API_PATH, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        if (response.status === 429) return 'rate_limited';
        const result = await response.json() as { ok?: unknown; error?: unknown };
        if (response.ok && result.ok === true) return 'ok';
        return result.error === 'verification_failed' ? 'verification_failed' : 'failed';
    } catch {
        return 'failed';
    }
}
