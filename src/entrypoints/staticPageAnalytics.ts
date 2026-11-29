/**
 * 地図以外のページ（航路一覧・航路詳細・プライバシーポリシー）のアクセス解析
 * 地図画面と同じく、Cookie 同意済みのときだけ遅延読み込みする。未同意なら静的 Cookie バナーを閉じた時点で読み込む
 */
import { createCookieConsent, scheduleGoogleAnalyticsLoad } from '../adapters/analytics/googleAnalyticsLoader';
import { bindStaticCookieBanner } from '../presentation/common/cookieBannerBinding';

export function startStaticPageAnalytics(documentRef: Document = document, windowRef: Window = window): void {
    const consent = createCookieConsent(documentRef, windowRef);
    if (consent.hasConsent()) {
        scheduleGoogleAnalyticsLoad(documentRef, windowRef);
        return;
    }
    bindStaticCookieBanner(consent, documentRef);
}
