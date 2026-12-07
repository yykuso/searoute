/**
 * サイト内の行き来（共通ヘッダー・「その他」メニュー・フッター）
 */
import { test, expect } from '@playwright/test';

test('地図画面の共通ヘッダーからサイト情報ページを開ける（旧版の地図上のハンバーガーメニューは無い）', async ({ page }) => {
    await page.goto('/index.html');

    const header = page.locator('header');
    await expect(header.getByRole('heading', { level: 1, name: 'おでかけ航路マップ' })).toBeVisible();
    await expect(header.getByRole('link', { name: 'マップ', exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('#hamburger-control')).toHaveCount(0);
    // 地図はヘッダーの下から始まる
    const headerBottom = await header.evaluate((element) => element.getBoundingClientRect().bottom);
    const mapTop = await page.locator('#map').evaluate((element) => element.getBoundingClientRect().top);
    expect(mapTop).toBeCloseTo(headerBottom, 0);

    await header.getByRole('link', { name: 'ご案内' }).click();
    await expect(page).toHaveURL(/\/about$/);
    await expect(page.getByRole('heading', { level: 1, name: 'サイト情報' })).toBeVisible();
});

test('地図画面のヘッダーの「その他」から規約などへ行け、背景タップ・Esc で閉じる', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/index.html');

    const header = page.locator('header');
    // 幅 390px（iPhone の標準サイズ）でもサイト名のロゴ・ナビ・その他が 1 行に収まる（入りきらないとロゴが 2 行目へ折り返す）
    const siteName = header.locator('h1 a img[src$="logo-text.svg"]');
    await expect(siteName).toBeVisible();
    expect(await siteName.evaluate((element) => element.offsetTop)).toBeLessThan(20);

    const toggle = header.getByText('その他', { exact: true }).first();
    const panel = page.locator('.site-menu-panel');
    await toggle.click();
    await expect(panel).toBeVisible();
    await expect(panel.getByRole('link')).toHaveText(['ご利用方法', 'データ・ライセンス', '利用規約', 'プライバシーポリシー', 'お問い合わせ']);

    // 背景（パネルの左側）のタップで閉じる
    await page.mouse.click(20, 400);
    await expect(panel).toBeHidden();

    await toggle.click();
    await expect(panel).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();

    await toggle.click();
    await panel.getByRole('link', { name: '利用規約' }).click();
    await expect(page).toHaveURL(/\/terms$/);
});

test('航路一覧のフッターからプライバシーポリシーページへ移れる', async ({ page }) => {
    await page.goto('/routeList.html');
    await expect(page.locator('footer').getByRole('link', { name: 'プライバシーポリシー' })).toHaveAttribute('href', '/privacy');
    await page.goto('/privacy.html');
    await expect(page.getByRole('heading', { level: 1, name: 'プライバシーポリシー' })).toBeVisible();
});
