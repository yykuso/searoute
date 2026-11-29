/**
 * 静的な Cookie バナー（StaticCookieBanner.tsx）の閉じる操作
 * 閉じたら同意を保存してアクセス解析を読み込み、<html data-cookie-banner> を外して非表示にする
 */
import type { CookieConsentPort } from './CookieBanner';

export const COOKIE_BANNER_ATTRIBUTE = 'data-cookie-banner';

export function bindStaticCookieBanner(consent: CookieConsentPort, documentRef: Document = document): void {
    documentRef.getElementById('cookie-close-btn')?.addEventListener('click', () => {
        consent.accept();
        documentRef.documentElement.removeAttribute(COOKIE_BANNER_ATTRIBUTE);
    }, { once: true });
}
