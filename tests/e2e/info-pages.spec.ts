/**
 * サイトの案内ページ（サイト情報・ご利用方法・データ・ライセンス）の本文
 */
import { test, expect } from '@playwright/test';

test('サイト情報ページに運営者と関連ページへのリンクを表示する', async ({ page }) => {
    await page.goto('/about.html');

    const main = page.locator('main');
    await expect(main.getByText('が個人で開発・運営しています。')).toBeVisible();
    await expect(main.locator('a[href="https://x.com/yy_kuso"]')).toBeVisible();
    await expect(main.locator('a[href="https://yy-kuso.com/"]')).toHaveText(/開発者のサイト/);
    await expect(main.locator('a[href="https://www.amazon.co.jp/hz/wishlist/ls/KF9GONGN9M1K"]')).toHaveText(/ほしいものリスト/);
    for (const href of ['/data', '/terms', '/privacy']) {
        await expect(main.locator(`a[href="${href}"]`)).toBeVisible();
    }
});

test('データ・ライセンスページに掲載基準・リポジトリ・ビルド番号を表示する', async ({ page }) => {
    await page.goto('/data.html');

    const main = page.locator('main');
    await expect(main.getByText('当サイトでは、船による人の移動を目的とした定期航路を主な掲載対象としています。')).toBeVisible();
    await expect(main.locator('ul').filter({ hasText: '発着地が同じ遊覧航路' }).getByRole('listitem')).toHaveCount(4);
    await expect(main.locator('a[href="https://github.com/yykuso/searoute/"]')).toBeVisible();
    await expect(main.locator('a[href="https://github.com/yykuso/searoute-pmtiles"]').first()).toBeVisible();
    await expect(main.locator('#site-build-number')).toHaveText(/^(local|[0-9a-f]{7})$/);
    await expect(main.locator('a[href="/style/LICENSE-maptiler-basic.md"]')).toHaveText('ライセンス全文');
});

test('ご利用方法ページのスクショが読み込まれ、サイト情報から行ける', async ({ page }) => {
    await page.goto('/about.html');
    await page.locator('main').getByRole('link', { name: 'ご利用方法' }).click();
    await expect(page).toHaveURL(/\/guide$/);
    await expect(page.getByRole('heading', { level: 1, name: 'ご利用方法' })).toBeVisible();

    const images = page.locator('main img');
    await expect(images).toHaveCount(3);
    for (const image of await images.all()) {
        await image.scrollIntoViewIfNeeded();
        await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth)).toBeGreaterThan(0);
    }
});
