// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const GA_SCRIPT = 'script[src^="https://www.googletagmanager.com/gtag/js"]';

function setUpBanner() {
    document.documentElement.setAttribute('data-cookie-banner', 'show');
    document.body.innerHTML = '<div id="cookie-banner"><button type="button" id="cookie-close-btn">×</button></div>';
}

function clearCookies() {
    for (const cookie of document.cookie.split('; ')) {
        const name = cookie.split('=')[0];
        if (name) document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/`;
    }
}

/** 読み込み済みフラグ（モジュール内）をテストごとに初期化する */
async function loadModule() {
    vi.resetModules();
    return import('../../src/entrypoints/staticPageAnalytics');
}

describe('startStaticPageAnalytics（地図以外のページのアクセス解析）', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        // requestIdleCallback が無い環境の分岐（load 後に setTimeout）を通す
        vi.stubGlobal('requestIdleCallback', undefined);
        clearCookies();
        document.head.innerHTML = '';
        setUpBanner();
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
        document.documentElement.removeAttribute('data-cookie-banner');
        clearCookies();
    });

    it('未同意なら GA を読み込まず、バナーを閉じたら同意を保存して読み込む', async () => {
        const { startStaticPageAnalytics } = await loadModule();
        startStaticPageAnalytics();
        vi.runAllTimers();
        expect(document.querySelector(GA_SCRIPT)).toBeNull();

        document.getElementById('cookie-close-btn')?.click();
        vi.runAllTimers();

        expect(document.cookie).toContain('cookieConsent=closed');
        expect(document.documentElement.hasAttribute('data-cookie-banner')).toBe(false);
        expect(document.querySelector(GA_SCRIPT)).not.toBeNull();
    });

    it('同意済みなら GA を遅延読み込みする', async () => {
        document.cookie = 'cookieConsent=closed;path=/';
        const { startStaticPageAnalytics } = await loadModule();
        startStaticPageAnalytics();
        expect(document.querySelector(GA_SCRIPT)).toBeNull();

        vi.runAllTimers();
        expect(document.querySelector(GA_SCRIPT)).not.toBeNull();
    });
});
