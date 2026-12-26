import { devices, test, expect } from '@playwright/test';

test('モバイルで右上コントロールの最初のタップはパネルを開くだけにする', async ({ browser }) => {
    const context = await browser.newContext({ ...devices['Pixel 7'] });
    const page = await context.newPage();
    await page.goto('/index.html');

    const routeToggle = page.getByRole('button', { name: '航路の表示切り替え' });
    await expect(routeToggle).toBeVisible({ timeout: 30_000 });
    const activeFilter = page.locator('#route-filter-control [data-route-filter-key="active"]');
    const routePanel = page.locator('#route-filter-control .map-panel-list');
    await expect(activeFilter).toBeChecked();
    await routeToggle.tap();
    await expect(routePanel).toBeVisible();
    // 開く動きのあと、画面の中に収まっている（画面の外に残っていても toBeVisible は通るため）
    await expect(routePanel).toBeInViewport({ ratio: 0.99 });
    await expect(activeFilter).toBeChecked();
    await page.touchscreen.tap(200, 200);
    await expect(routePanel).toBeHidden();

    const checkedBaseLayer = page.locator('#layers-control input[type="radio"]:checked');
    const baseLayerIdBeforeTap = await checkedBaseLayer.getAttribute('id');
    await page.getByRole('button', { name: '地図の表示切り替え' }).tap();
    const basePanel = page.locator('#layers-control .map-panel-list');
    await expect(basePanel).toBeVisible();
    await expect(basePanel).toBeInViewport({ ratio: 0.99 });
    await expect(checkedBaseLayer).toHaveAttribute('id', baseLayerIdBeforeTap);
    await page.touchscreen.tap(200, 200);
    await expect(basePanel).toBeHidden();

    await context.close();
});

test('マップUIのピンチ拡大と意図しないドラッグを抑止する', async ({ page }) => {
    await page.goto('/index.html');

    await expect(page.locator('html')).toHaveCSS('overscroll-behavior-y', 'none');
    await expect(page.locator('body')).toHaveCSS('overscroll-behavior-y', 'none');

    await expect(page.locator('header.site-header-map')).toHaveCSS('touch-action', 'none');

    const controls = page.locator('.maplibregl-ctrl');
    await expect(controls.first()).toBeVisible({ timeout: 30_000 });

    await expect(page.locator('#layers-control')).toHaveCSS('touch-action', 'pan-y');
    await expect(page.locator('.maplibregl-ctrl button').first()).toHaveCSS('touch-action', 'none');
    await expect(page.locator('.map-panel-toggle').first()).toHaveCSS('touch-action', 'none');
    await expect(page.locator('.maplibregl-ctrl-geocoder--collapsed')).toHaveCSS('touch-action', 'none');
    await expect(page.locator('.maplibregl-ctrl-attrib')).toHaveCSS('touch-action', 'none');

    const menuPanels = page.locator('.map-panel-list');
    await expect(menuPanels).toHaveCount(3);
    const menuPanelStyles = await menuPanels.evaluateAll((elements) => elements.map((element) => ({
        overflowY: getComputedStyle(element).overflowY,
        overscrollBehaviorY: getComputedStyle(element).overscrollBehaviorY,
        touchAction: getComputedStyle(element).touchAction,
    })));
    expect(menuPanelStyles).toEqual([
        { overflowY: 'auto', overscrollBehaviorY: 'contain', touchAction: 'pan-y' },
        { overflowY: 'auto', overscrollBehaviorY: 'contain', touchAction: 'pan-y' },
        { overflowY: 'auto', overscrollBehaviorY: 'contain', touchAction: 'pan-y' },
    ]);

    const searchSuggestions = page.locator('.maplibregl-ctrl-geocoder .suggestions');
    await expect(searchSuggestions).toHaveCount(1);
    await expect(searchSuggestions).toHaveCSS('overflow-y', 'auto');
    await expect(searchSuggestions).toHaveCSS('overscroll-behavior-y', 'contain');
    await expect(searchSuggestions).toHaveCSS('touch-action', 'pan-y');
});

test('PCではクリックで開き、斜めに移動しても閉じず、外側のクリックとEscで閉じる', async ({ page }) => {
    await page.goto('/index.html');
    const toggle = page.getByRole('button', { name: '航路の表示切り替え' });
    const panel = page.locator('#route-filter-control .map-panel-list');
    await expect(toggle).toBeVisible({ timeout: 30_000 });

    await toggle.hover();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await toggle.click();
    await expect(panel).toBeInViewport({ ratio: 0.99 });

    // ボタンの真下の地図の上を通って、パネルの左下へ
    const button = (await toggle.boundingBox())!;
    const box = (await panel.boundingBox())!;
    await page.mouse.move(button.x + button.width / 2, box.y + box.height - 10, { steps: 10 });
    await page.mouse.move(box.x + 10, box.y + box.height - 10, { steps: 10 });
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');

    await page.mouse.click(200, 400);
    await expect(panel).toBeHidden();

    await toggle.click();
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();

    await toggle.click();
    await page.getByRole('button', { name: '地図の表示切り替え' }).click();
    await expect(panel).toBeHidden();
    await expect(page.locator('#layers-control .map-panel-list')).toBeVisible();
});

test('選択中の項目だけを太字にする', async ({ page }) => {
    await page.goto('/index.html');

    const routeControl = page.locator('#route-filter-control');
    const baseControl = page.locator('#layers-control');
    await expect(routeControl).toBeVisible({ timeout: 30_000 });
    const tileLabel = (id: string) => page.locator(`.layer-tile:has([id="${id}"]) .layer-tile-label`);

    await routeControl.getByRole('button', { name: '航路の表示切り替え' }).click();
    const cruise = page.locator('[id="geojson_cruise"]');
    await cruise.check();
    await expect(tileLabel('geojson_cruise')).toHaveCSS('font-weight', '700');
    await cruise.uncheck();
    await expect(tileLabel('geojson_cruise')).toHaveCSS('font-weight', '500');

    const active = routeControl.locator('[data-route-filter-key="active"]');
    const activeLabel = routeControl.locator('.route-filter-chip:has([data-route-filter-key="active"]) span');
    await expect(activeLabel).toHaveCSS('font-weight', '700');
    await active.uncheck();
    await expect(activeLabel).toHaveCSS('font-weight', '500');

    await routeControl.getByRole('button', { name: '閉じる' }).click();
    await expect(routeControl.locator('.map-panel-list')).toBeHidden();

    await baseControl.getByRole('button', { name: '地図の表示切り替え' }).click();
    await page.locator('[id="OSM Bright"]').check();
    await expect(tileLabel('OSM Bright')).toHaveCSS('font-weight', '700');
    await page.locator('[id="地理院 淡色"]').check();
    await expect(page.locator('[id="OSM Bright"]')).not.toBeChecked();
    await expect(tileLabel('OSM Bright')).toHaveCSS('font-weight', '500');
});

test('スマホでパネルを開くとドロワーはタイトルだけに縮み、閉じても縮んだまま残る', async ({ browser }) => {
    const context = await browser.newContext({ ...devices['Pixel 7'] });
    await context.addCookies([{ name: 'cookieConsent', value: 'closed', url: 'http://127.0.0.1:4173' }]);
    const page = await context.newPage();
    await page.goto('/index.html?share=coord&lat=34.4&lng=134.0');

    const drawerHeight = async () => (await page.locator('#detail-drawer').boundingBox())?.height ?? 0;
    await expect(page.locator('#detail-drawer-title')).not.toBeEmpty({ timeout: 30_000 });
    await expect.poll(drawerHeight).toBeGreaterThan(200);

    await page.getByRole('button', { name: '航路の表示切り替え' }).tap();
    await expect.poll(drawerHeight).toBeLessThan(80);
    await page.locator('.layer-tile:has([id="geojson_cruise"])').tap();
    await expect(page.locator('[id="geojson_cruise"]')).toBeChecked();
    await page.locator('#route-filter-control').getByRole('button', { name: '閉じる' }).tap();

    await expect(page.locator('#route-filter-control .map-panel-list')).toBeHidden();
    await expect(page.locator('#detail-drawer')).toBeVisible();
    expect(await drawerHeight()).toBeLessThan(80);

    await context.close();
});

test('航路フィルターを変更して表示とCookieへ反映する', async ({ page }) => {
    await page.goto('/index.html');

    const filterControl = page.locator('#route-filter-control');
    const filterToggle = filterControl.getByRole('button', { name: '航路の表示切り替え' });
    await expect(filterToggle).toBeVisible({ timeout: 30_000 });

    await filterToggle.click();

    const activeFilter = filterControl.locator('[data-route-filter-group="status"][data-route-filter-key="active"]');
    const seasonFilter = filterControl.locator('[data-route-filter-group="status"][data-route-filter-key="season"]');
    const suspendedFilter = filterControl.locator('[data-route-filter-group="status"][data-route-filter-key="suspend"]');

    await expect(activeFilter).toBeChecked();
    await expect(seasonFilter).toBeChecked();
    await expect(suspendedFilter).not.toBeChecked();

    await suspendedFilter.check();

    await expect(filterToggle).toHaveClass(/is-marked/);

    const savedFilters = await page.evaluate(() => {
        const cookie = document.cookie
            .split('; ')
            .find((entry) => entry.startsWith('routeFilters='));
        return cookie ? JSON.parse(decodeURIComponent(cookie.split('=')[1])) : null;
    });

    expect(savedFilters).toEqual({
        status: { active: true, season: true, suspend: true },
        carriage: { car: false, bike: false, bicycle: false },
    });

    await filterControl.getByRole('button', { name: '絞り込みを解除' }).click();
    await expect(suspendedFilter).not.toBeChecked();
    await expect(filterToggle).not.toHaveClass(/is-marked/);
});
