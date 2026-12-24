import { test, expect } from '@playwright/test';

// ビルドは SEAROUTE_SKIP_ROUTE_DATA=1 なので、一覧用 JSON はブラウザで取得する。そこをモックする
test.beforeEach(async ({ page }) => {
    await page.route('https://pmtiles.searoute.info/lightweight/*.json', async (route) => {
        const fileName = new URL(route.request().url()).pathname.split('/').pop();
        const records = fileName === 'seaRoute.json'
            ? [
                {
                    routeId: 2,
                    businessName: 'Example Ferry',
                    routeName: 'Ocean [Route]',
                    information: '毎日運航',
                    url: 'https://example.com/timetable',
                },
                {
                    routeId: 10,
                    businessName: 'Island Lines',
                    routeName: '離島航路',
                    note: 'season',
                },
            ]
            : fileName === 'seaRoute_overseas.json'
                ? [
                    { routeId: 'KR010101', businessName: 'Korea Line', routeName: '釜山～済州' },
                    { routeId: 'KR010201', businessName: 'Korea Line', routeName: '莞島～済州' },
                    { routeId: 'TW010101', businessName: 'Taiwan Line', routeName: '布袋～馬公' },
                    { routeId: 'NZ010101', businessName: 'NZ Line', routeName: 'ウェリントン～ピクトン' },
                ]
                : [];

        await route.fulfill({ json: { records } });
    });
});

test('航路一覧を描画して検索・リセットできる', async ({ page }) => {
    await page.goto('/routeList.html');

    const domesticRows = page.locator('.sea-route-table tbody tr');
    await expect(domesticRows).toHaveCount(2);
    await expect(domesticRows.first()).toContainText('Ocean [Route]');
    await expect(domesticRows.nth(1)).toHaveClass(/season-row/);

    const routeLink = domesticRows.first().locator('td').nth(2).getByRole('link');
    await expect(routeLink).toHaveAttribute('href', '/route/2/');
    await expect(routeLink).not.toHaveAttribute('target', /./);

    await page.getByPlaceholder('検索キーワードを入力').fill('[Route]');

    await expect(domesticRows.first()).toBeVisible();
    await expect(domesticRows.first().locator('span')).toHaveText('[Route]');
    await expect(domesticRows.nth(1)).toBeHidden();

    await page.getByRole('button', { name: '検索語を消去' }).click();

    await expect(domesticRows.nth(1)).toBeVisible();
    await expect(page.locator('#searchbox')).toHaveValue('');
});

test('スマホ幅では横スクロールせず行をカードで表示する', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto('/routeList.html');
    const row = page.locator('.sea-route-table tbody tr').first();
    await expect(row).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    await expect(page.locator('.sea-route-table thead')).toHaveCSS('position', 'absolute'); // sr-only
    await expect(row).toHaveCSS('display', 'flex');

    // カードは航路名から始まる（DOM の列順は 航路ID・事業者名・航路名… のまま、CSS の order で並べ替える）
    const routeNameBox = await row.locator('td[data-column="routeName"]').boundingBox();
    const businessNameBox = await row.locator('td[data-column="businessName"]').boundingBox();
    expect(routeNameBox && businessNameBox && routeNameBox.y < businessNameBox.y).toBe(true);
});

test('スマホ幅でも検索で一致しない行は隠れたまま', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto('/routeList.html');
    const rows = page.locator('.sea-route-table tbody tr');
    await expect(rows).toHaveCount(2);

    await page.getByPlaceholder('検索キーワードを入力').fill('[Route]');

    await expect(rows.first()).toBeVisible();
    await expect(rows.nth(1)).toBeHidden();
    await expect(rows.nth(1)).toHaveCSS('display', 'none');
});

test('PC幅では表として表示する', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/routeList.html');
    await expect(page.locator('.sea-route-table tbody tr').first()).toHaveCSS('display', 'table-row');
});

test('海外の国内航路は、検索で一致した航路のある地域と国の見出しだけを残す', async ({ page }) => {
    await page.goto('/routeList.html');
    const headings = page.locator('.overseas-sea-route-table tbody th:visible');
    await expect(headings).toHaveText(['アジア（3）', '韓国（2）', '台湾（1）', 'オセアニア（1）', 'ニュージーランド（1）']);

    await page.getByPlaceholder('検索キーワードを入力').fill('釜山');

    await expect(headings).toHaveText(['アジア（3）', '韓国（2）']);
});

test('前のリンク #korea で韓国の見出しが固定の見出しに隠れずに見える', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 400 });
    await page.goto('/routeList.html');
    await expect(page.locator('#korea')).toBeAttached();
    await page.evaluate(() => { location.hash = 'korea'; });
    const heading = await page.locator('#korea').boundingBox();
    const thead = await page.locator('.overseas-sea-route-table thead th').first().boundingBox();
    expect(heading && thead && heading.y >= thead.y + thead.height - 1).toBe(true);
});
