import { devices, test, expect } from '@playwright/test';

test('モバイルで右上コントロールの最初のタップはパネルを開くだけにする', async ({ browser }) => {
    const context = await browser.newContext({ ...devices['Pixel 7'] });
    const page = await context.newPage();
    await page.goto('/index.html');

    const filterToggle = page.getByRole('button', { name: '航路フィルタ' });
    await expect(filterToggle).toBeVisible({ timeout: 30_000 });
    const activeFilter = page.locator('#route-filter-control [data-route-filter-key="active"]');
    await expect(activeFilter).toBeChecked();
    await filterToggle.tap();
    const filterList = page.locator('.maplibregl-ctrl-filter-list');
    await expect(filterList).toBeVisible();
    await expect(activeFilter).toBeChecked();
    await page.touchscreen.tap(200, 500);
    await expect(filterList).toBeHidden();

    const layersToggle = page.locator('.maplibregl-ctrl-layers-toggle');
    const checkedBaseLayer = page.locator('#layers-control input[type="radio"]:checked');
    const baseLayerIdBeforeTap = await checkedBaseLayer.getAttribute('id');
    await layersToggle.tap();
    const layersList = page.locator('.maplibregl-ctrl-layers-list');
    await expect(layersList).toBeVisible();
    await expect(checkedBaseLayer).toHaveAttribute('id', baseLayerIdBeforeTap);
    await page.touchscreen.tap(200, 500);
    await expect(layersList).toBeHidden();

    await filterToggle.tap();
    await expect(filterList).toBeVisible();
    await expect(activeFilter).toBeChecked();
    await page.touchscreen.tap(200, 500);
    await expect(filterList).toBeHidden();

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
    await expect(page.locator('.maplibregl-ctrl-layers-toggle')).toHaveCSS('touch-action', 'none');
    await expect(page.locator('.maplibregl-ctrl-geocoder--collapsed')).toHaveCSS('touch-action', 'none');
    await expect(page.locator('.maplibregl-ctrl-attrib')).toHaveCSS('touch-action', 'none');

    const menuPanels = page.locator('.maplibregl-ctrl-layers-list, .maplibregl-ctrl-filter-list');
    await expect(menuPanels).toHaveCount(2);
    const menuPanelStyles = await menuPanels.evaluateAll((elements) => elements.map((element) => ({
        overflowY: getComputedStyle(element).overflowY,
        overscrollBehaviorY: getComputedStyle(element).overscrollBehaviorY,
        touchAction: getComputedStyle(element).touchAction,
    })));
    expect(menuPanelStyles).toEqual([
        { overflowY: 'auto', overscrollBehaviorY: 'contain', touchAction: 'pan-y' },
        { overflowY: 'auto', overscrollBehaviorY: 'contain', touchAction: 'pan-y' },
    ]);

    const searchSuggestions = page.locator('.maplibregl-ctrl-geocoder .suggestions');
    await expect(searchSuggestions).toHaveCount(1);
    await expect(searchSuggestions).toHaveCSS('overflow-y', 'auto');
    await expect(searchSuggestions).toHaveCSS('overscroll-behavior-y', 'contain');
    await expect(searchSuggestions).toHaveCSS('touch-action', 'pan-y');
});

test('航路フィルタは選択中の項目だけを太字にする', async ({ page }) => {
    await page.goto('/index.html');

    const filterControl = page.locator('#route-filter-control');
    await expect(filterControl).toBeVisible({ timeout: 30_000 });
    await filterControl.hover();

    const checkbox = filterControl.locator('[data-route-filter-key="active"]');
    const label = checkbox.locator('xpath=following-sibling::span[contains(@class, "route-filter-item-label")]');
    await checkbox.check();
    await expect(label).toHaveCSS('font-weight', '600');
    await checkbox.uncheck();
    await expect(label).toHaveCSS('font-weight', '500');
});

test('レイヤー項目をオフにすると通常の文字ウェイトへ戻る', async ({ page }) => {
    await page.goto('/index.html');

    const layersControl = page.locator('#layers-control');
    await expect(layersControl).toBeVisible({ timeout: 30_000 });
    await layersControl.hover();

    const checkbox = layersControl.locator('input[type="checkbox"]').first();
    const layerItem = checkbox.locator('..');
    const label = layerItem.locator('label');
    await expect(checkbox).toBeVisible();

    await checkbox.check();
    await expect(label).toHaveCSS('font-weight', '600');

    await checkbox.uncheck();
    await layerItem.hover();
    await expect(label).toHaveCSS('font-weight', '500');

    const radios = layersControl.locator('input[type="radio"]');
    const previousRadio = radios.first();
    const nextRadio = radios.nth(1);
    const previousLabel = previousRadio.locator('..').locator('label');

    await previousRadio.check();
    await expect(previousLabel).toHaveCSS('font-weight', '600');

    await nextRadio.check();
    await expect(previousRadio).not.toBeChecked();
    await expect(previousLabel).toHaveCSS('font-weight', '500');
});

test('航路フィルターを変更して表示とCookieへ反映する', async ({ page }) => {
    await page.goto('/index.html');

    const filterControl = page.locator('#route-filter-control');
    const filterToggle = filterControl.getByRole('button', { name: '航路フィルタ' });
    await expect(filterToggle).toBeVisible({ timeout: 30_000 });

    await filterControl.hover();

    const activeFilter = filterControl.locator('[data-route-filter-group="status"][data-route-filter-key="active"]');
    const seasonFilter = filterControl.locator('[data-route-filter-group="status"][data-route-filter-key="season"]');
    const suspendedFilter = filterControl.locator('[data-route-filter-group="status"][data-route-filter-key="suspend"]');

    await expect(activeFilter).toBeChecked();
    await expect(seasonFilter).toBeChecked();
    await expect(suspendedFilter).not.toBeChecked();

    await suspendedFilter.check();

    await expect(filterToggle).toHaveClass(/route-filter-active/);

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
});
