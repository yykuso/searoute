import { devices, test, expect } from '@playwright/test';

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
    // 幅 390px（iPhone の標準サイズ）でもサイト名・ナビ・その他が 1 行に収まる
    const siteName = header.locator('h1 a span');
    await expect(siteName).toBeVisible();
    expect(await siteName.evaluate((element) => element.offsetTop)).toBeLessThan(20);

    const toggle = header.getByText('その他', { exact: true }).first();
    const panel = page.locator('.site-menu-panel');
    await toggle.click();
    await expect(panel).toBeVisible();
    await expect(panel.getByRole('link')).toHaveText(['データ・ライセンス', '利用規約', 'プライバシーポリシー', 'お問い合わせ']);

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