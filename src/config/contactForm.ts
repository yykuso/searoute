/** お問い合わせフォームの設定。サイトキーは公開してよい値（シークレットキーは Worker の Secret にだけ置く） */
export const CONTACT_API_PATH = '/api/contact';
export const TURNSTILE_ACTION = 'contact';

const TURNSTILE_SITE_KEYS: Record<string, string> = {
    'searoute.info': '0x4AAAAAAGcOIbu8Q3ba8BYi',
    // ローカルは Cloudflare が公開している、必ず通るテストキー
    '127.0.0.1': '1x00000000000000000000AA',
    localhost: '1x00000000000000000000AA',
};

/** 送信できるホストならサイトキー、できないホスト（プレビューなど）なら null */
export function getTurnstileSiteKey(hostname: string): string | null {
    return Object.hasOwn(TURNSTILE_SITE_KEYS, hostname) ? TURNSTILE_SITE_KEYS[hostname] : null;
}
