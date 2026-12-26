import { devices, expect, test } from '@playwright/test';

// Service Worker 経由の fetch は page.route で差し替えられないため無効化する
test.use({ serviceWorkers: 'block' });

const COUNTRIES = { records: [
    { country: 'KR', bbox: [124.6, 33.1, 130.9, 38.2] },
    { country: 'FJ', bbox: [177.1, -18.2, 180.1, -16.8] },
] };

test.beforeEach(async ({ page }) => {
    await page.route('https://pmtiles.searoute.info/lightweight/overseasCountries.json', (route) => route.fulfill({ json: COUNTRIES }));
});

async function expectSavedCenter(page: import('@playwright/test').Page, [lng, lat]: [number, number]) {
    await expect.poll(async () => {
        const cookie = (await page.context().cookies()).find(({ name }) => name === 'mapCenter');
        const center = cookie ? JSON.parse(decodeURIComponent(cookie.value)) as [number, number] : [0, 0];
        return Math.max(Math.abs(center[0] - lng), Math.abs(center[1] - lat));
    }, { timeout: 15_000 }).toBeLessThan(0.5);
}

test('右上のボタンから海外の国を選ぶと、パネルを閉じてその国の航路へ移動する', async ({ page }) => {
    await page.context().addCookies([{ name: 'cookieConsent', value: 'true', url: 'http://127.0.0.1:4173' }]);
    await page.goto('/index.html');
    const control = page.locator('#destination-control');
    await expect(control).toBeVisible({ timeout: 30_000 });
    await control.getByRole('button', { name: '地域・国を選んで移動' }).click();
    const panel = control.locator('.map-panel-list');
    await expect(panel).toBeInViewport({ ratio: 0.99 });
    await control.getByRole('button', { name: 'オセアニア' }).click();
    await control.getByRole('button', { name: /フィジー/ }).click();

    await expect(panel).toBeHidden();
    await expect(page.locator('[id="geojson_overseas_sea_route"]')).toBeChecked();
    await expectSavedCenter(page, [178.6, -17.5]);
});

test('スマホでは下から開くパネルで日本の地域を選べる', async ({ browser }) => {
    const context = await browser.newContext({ ...devices['Pixel 7'] });
    const page = await context.newPage();
    await page.goto('/index.html');
    const control = page.locator('#destination-control');
    await expect(control).toBeVisible({ timeout: 30_000 });
    await control.getByRole('button', { name: '地域・国を選んで移動' }).tap();
    const panel = control.locator('.map-panel-list');
    await expect(panel).toBeInViewport({ ratio: 0.99 });
    await control.getByRole('button', { name: '北海道' }).tap();
    await expect(panel).toBeHidden();
    await expectSavedCenter(page, [142.6, 43.5]);

    // 全国は、狭い画面でも北海道から与那国島まで入る縮尺にする（画面幅 412px で経度 23 度分）
    await control.getByRole('button', { name: '地域・国を選んで移動' }).tap();
    await control.getByRole('button', { name: '日本全国' }).tap();
    await expectSavedCenter(page, [134.4, 35.7]);
    const zoom = (await context.cookies()).find(({ name }) => name === 'mapZoom');
    expect(Number(zoom?.value)).toBeLessThan(Math.log2((412 / 512) * (360 / 23)));
    await context.close();
});

test('一覧の「地図で見る」の URL で開くと、その国へ移動してクエリを消す', async ({ page }) => {
    await page.context().addCookies([{ name: 'cookieConsent', value: 'true', url: 'http://127.0.0.1:4173' }]);
    await page.goto('/?overseas=KR');
    await expect(page.locator('[id="geojson_overseas_sea_route"]')).toBeChecked({ timeout: 30_000 });
    await expectSavedCenter(page, [127.75, 35.7]);
    await expect(page).toHaveURL('/');
});
