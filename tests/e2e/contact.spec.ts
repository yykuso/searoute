import { test, expect } from '@playwright/test';

const TURNSTILE_STUB = 'window.turnstile = { render: () => "id", getResponse: () => "token", reset: () => {} };';

test.describe('お問い合わせページ', () => {
    test('送信に失敗しても入力が残り、再送できる', async ({ page }) => {
        await page.route('https://challenges.cloudflare.com/**', (route) => route.fulfill({ contentType: 'text/javascript', body: TURNSTILE_STUB }));
        let count = 0;
        await page.route('**/api/contact', (route) => {
            count += 1;
            return count === 1 ? route.fulfill({ status: 502, json: { ok: false, error: 'send_failed' } }) : route.fulfill({ json: { ok: true } });
        });
        await page.goto('/contact.html');
        await page.getByLabel('本文').fill('テスト');
        await page.getByRole('button', { name: '送信する' }).click();
        await expect(page.getByRole('status')).toContainText('送信できませんでした');
        await expect(page.getByLabel('本文')).toHaveValue('テスト');
        await page.getByRole('button', { name: '送信する' }).click();
        await expect(page.getByRole('status')).toContainText('送信しました');
        await expect(page.locator('#contact-form')).toBeHidden();
    });

    test('Turnstile を読み込めなければ Twitter を案内する', async ({ page }) => {
        await page.route('https://challenges.cloudflare.com/**', (route) => route.abort());
        await page.goto('/contact.html');
        await expect(page.locator('#contact-fallback')).toBeVisible();
        await expect(page.getByRole('button', { name: '送信する' })).toBeDisabled();
    });

    test('スマホ幅で横にはみ出さない', async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 640 });
        await page.route('https://challenges.cloudflare.com/**', (route) => route.fulfill({ contentType: 'text/javascript', body: TURNSTILE_STUB }));
        await page.goto('/contact.html');
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });
});
