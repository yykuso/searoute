/** お問い合わせフォーム（ContactPage.tsx）の送信動作。失敗したときは入力を残し、そのまま再送できるようにする */
import { validateContact, type ContactField, type ContactInput } from '../../domain/contact';

type Widget = { getToken(): string; reset(): void };
type SendResult = 'ok' | 'rate_limited' | 'verification_failed' | 'failed';

export type ContactFormServices = {
    /** 送信できないホストでは null */
    siteKey: string | null;
    createWidget(container: HTMLElement, siteKey: string): Promise<Widget>;
    send(payload: ContactInput & { website: string; token: string }): Promise<SendResult>;
};

const FIELD_MESSAGES: Record<ContactField, string> = {
    category: '種別を選んでください。',
    message: '本文を入力してください（4,000字まで）。',
    email: 'メールアドレスの形式を確認してください。',
    pageUrl: '対象ページには https://searoute.info/ で始まるURLを入力してください。',
};

const FAILURE_MESSAGES: Record<Exclude<SendResult, 'ok'>, string> = {
    rate_limited: '送信の回数が多すぎます。1分ほど待ってから、もう一度お試しください。',
    verification_failed: '確認に失敗しました。もう一度確認してから送信してください。',
    failed: '送信できませんでした。時間をおいて、もう一度お試しください。',
};

export async function bindContactForm(services: ContactFormServices, documentRef: Document = document): Promise<void> {
    const form = documentRef.querySelector<HTMLFormElement>('#contact-form');
    const button = documentRef.querySelector<HTMLButtonElement>('#contact-submit');
    const status = documentRef.querySelector<HTMLElement>('#contact-status');
    const fallback = documentRef.querySelector<HTMLElement>('#contact-fallback');
    const unavailable = documentRef.querySelector<HTMLElement>('#contact-unavailable');
    const container = documentRef.querySelector<HTMLElement>('#contact-turnstile');
    if (!form || !button || !status || !fallback || !unavailable || !container) return;

    // 送信の準備ができる前に Enter で送られても、ページを移動させない
    form.addEventListener('submit', (event) => event.preventDefault());
    if (services.siteKey === null) {
        unavailable.hidden = false;
        form.hidden = true;
        return;
    }

    let widget: Widget;
    try {
        widget = await services.createWidget(container, services.siteKey);
    } catch {
        status.textContent = '送信の準備ができませんでした。広告ブロックなどを無効にして、ページを再読み込みしてください。';
        fallback.hidden = false;
        return;
    }

    let sending = false;
    button.disabled = false;
    form.addEventListener('submit', async () => {
        if (sending) return;
        const data = new FormData(form);
        const text = (name: string) => String(data.get(name) ?? '');
        for (const element of form.querySelectorAll('[aria-invalid]')) element.removeAttribute('aria-invalid');
        const validation = validateContact({ category: text('category'), message: text('message'), email: text('email'), pageUrl: text('pageUrl') });
        if (!validation.ok) {
            status.textContent = FIELD_MESSAGES[validation.field];
            const field = form.querySelector<HTMLElement>(`[name="${validation.field}"]`);
            field?.setAttribute('aria-invalid', 'true');
            field?.focus();
            return;
        }
        const token = widget.getToken();
        if (!token) {
            status.textContent = '「送信する」の上の確認が終わってから送信してください。';
            return;
        }

        sending = true;
        button.disabled = true;
        fallback.hidden = true;
        status.textContent = '送信しています…';
        const result = await services.send({ ...validation.value, website: text('website'), token });
        sending = false;
        if (result === 'ok') {
            form.reset();
            form.hidden = true;
            status.textContent = '送信しました。お問い合わせありがとうございます。';
            status.focus();
            return;
        }
        // トークンは 1 回しか使えない
        widget.reset();
        button.disabled = false;
        status.textContent = FAILURE_MESSAGES[result];
        fallback.hidden = false;
    });
}
