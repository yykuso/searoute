import { test, expect } from '@playwright/test';

const GA_SCRIPT = 'script[src^="https://www.googletagmanager.com/gtag/js"]';

test.describe('地図以外のページの Cookie バナーとアクセス解析', () => {
    test.beforeEach(async ({ page }) => {
        // 外部送信はしない
        await page.route('https://www.googletagmanager.com/**', (route) => route.fulfill({ status: 200, body: '' }));
    });

    for (const path of ['/routeList.html', '/privacy.html']) {
        test(`${path}: 未同意ならバナーを出し、閉じるまで GA を読み込まない`, async ({ page }) => {
            await page.goto(path);
            const banner = page.locator('#cookie-banner');
            await expect(banner).toBeVisible();
            await expect(banner.getByRole('link', { name: 'プライバシーポリシー' })).toHaveAttribute('href', '/privacy');
            await page.waitForLoadState('load');
            await expect(page.locator(GA_SCRIPT)).toHaveCount(0);

            await page.locator('#cookie-close-btn').click();
            await expect(banner).toBeHidden();
            await expect(page.locator(GA_SCRIPT)).toHaveCount(1);
            const cookies = await page.context().cookies();
            expect(cookies.find((cookie) => cookie.name === 'cookieConsent')?.value).toBe('closed');
        });
    }

    test('同意済みならバナーを出さず GA を読み込む', async ({ page, context }) => {
        await context.addCookies([{ name: 'cookieConsent', value: 'closed', url: 'http://127.0.0.1:4173' }]);
        await page.goto('/routeList.html');
        await expect(page.locator('#cookie-banner')).toBeHidden();
        await expect(page.locator(GA_SCRIPT)).toHaveCount(1);
    });

    test('航路一覧のフッターからプライバシーポリシーページへ移れる', async ({ page }) => {
        await page.goto('/routeList.html');
        await expect(page.locator('footer').getByRole('link', { name: 'プライバシーポリシー' })).toHaveAttribute('href', '/privacy');
        await page.goto('/privacy.html');
        await expect(page.getByRole('heading', { level: 1, name: 'プライバシーポリシー' })).toBeVisible();
    });
});
