/** お問い合わせの入力項目と検証（フォームの画面と workers/contact の両方で使う） */
export const CONTACT_CATEGORIES = [
    { value: 'data', label: 'データの追加・修正' },
    { value: 'request', label: 'ご要望' },
    { value: 'other', label: 'その他' },
] as const;

export const CONTACT_LIMITS = { message: 4000, email: 254, pageUrl: 2048 } as const;
export const CONTACT_SITE_ORIGIN = 'https://searoute.info';

export type ContactCategory = (typeof CONTACT_CATEGORIES)[number]['value'];
export type ContactInput = { category: ContactCategory; message: string; email: string; pageUrl: string };
export type ContactField = keyof ContactInput;
export type ContactValidation = { ok: true; value: ContactInput } | { ok: false; field: ContactField };

// 宛先の区切りやヘッダーとして解釈され得る文字（空白・制御文字・カンマ・括弧・引用符など）を含まない、普通の形のアドレスだけを通す
const EMAIL_PATTERN = /^[a-z0-9.!#$%&*+/=?^_{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;

function isSitePageUrl(text: string): boolean {
    if (/\s/.test(text) || !URL.canParse(text)) return false;
    const url = new URL(text);
    return url.origin === CONTACT_SITE_ORIGIN && url.username === '' && url.password === '';
}

/** 文字列なら前後の空白と改行コードをそろえる。未指定は空、文字列以外は null */
function toText(value: unknown): string | null {
    if (value === undefined) return '';
    return typeof value === 'string' ? value.replace(/\r\n?/g, '\n').trim() : null;
}

export function validateContact(input: unknown): ContactValidation {
    const source = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>;
    const category = CONTACT_CATEGORIES.find(({ value }) => value === source.category)?.value;
    if (!category) return { ok: false, field: 'category' };

    const message = toText(source.message);
    if (!message || message.length > CONTACT_LIMITS.message) return { ok: false, field: 'message' };

    const email = toText(source.email);
    if (email === null || email.length > CONTACT_LIMITS.email || (email !== '' && !EMAIL_PATTERN.test(email))) return { ok: false, field: 'email' };

    const pageUrl = toText(source.pageUrl);
    if (pageUrl === null || pageUrl.length > CONTACT_LIMITS.pageUrl || (pageUrl !== '' && !isSitePageUrl(pageUrl))) return { ok: false, field: 'pageUrl' };

    return { ok: true, value: { category, message, email, pageUrl } };
}
