import { test, expect } from '@playwright/test';

test('React エントリーからService Workerを登録する', async ({ page }) => {
    await page.goto('/index.html');

    // 旧 JS（js/ legacy/）のスクリプトは読み込まない
    await expect(page.locator('script[src*="js/entrypoints"], script[src*="legacy/"]')).toHaveCount(0);
    const serviceWorkerUrl = await page.evaluate(async () => {
        const registration = await navigator.serviceWorker.ready;
        return registration.active?.scriptURL;
    });

    expect(serviceWorkerUrl).toMatch(/\/service-worker\.js$/);
});
