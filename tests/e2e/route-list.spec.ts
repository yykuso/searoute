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

test('種類のタブで、日本国内・海外国内・国際航路のページを行き来できる', async ({ page }) => {
    await page.goto('/routeList.html');
    const tabs = page.getByRole('navigation', { name: '航路の種類' });
    await tabs.getByRole('link', { name: '国際航路' }).click();
    await expect(page).toHaveURL(/\/internationalRouteList$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('国際フェリー・旅客船 航路一覧');
    await tabs.getByRole('link', { name: '海外国内' }).click();
    await expect(page).toHaveURL(/\/overseasRouteList$/);
    await expect(page.getByRole('heading', { level: 2 })).toHaveText([/^アジア（3）/, /^オセアニア（1）/]);
});

test('海外の国の一覧から国を選ぶと、地域のページのその国の表へ移る', async ({ page }) => {
    await page.goto('/overseasRouteList.html');
    await page.getByRole('link', { name: /^ニュージーランド/ }).click();
    await expect(page).toHaveURL(/\/overseasRouteList\/oceania#country-nz$/);
    await expect(page.locator('#country-nz tbody tr')).toHaveCount(1);
    await expect(page.getByRole('navigation', { name: '海外の地域' }).locator('[aria-current]')).toHaveText('オセアニア');
});

test('海外の地域のページは、検索で一致した航路のある国の見出しだけを残す', async ({ page }) => {
    await page.goto('/overseasRouteList/asia.html');
    const headings = page.locator('h2:visible');
    await expect(headings).toHaveText(['韓国（2）', '台湾（1）']);

    await page.getByPlaceholder('検索キーワードを入力').fill('釜山');

    await expect(headings).toHaveText(['韓国（2）']);
});

test('前のリンク #korea・#international は、移った先のページを開く', async ({ page }) => {
    await page.goto('/routeList.html#international');
    await expect(page).toHaveURL(/\/internationalRouteList$/);

    await page.setViewportSize({ width: 1280, height: 400 });
    await page.goto('/routeList.html#korea');
    await expect(page).toHaveURL(/\/overseasRouteList\/asia#korea$/);
    await expect(page.locator('#korea h2')).toBeVisible();
    // 国の見出しが検索欄に隠れない
    await page.evaluate(() => { location.hash = ''; location.hash = 'korea'; });
    const heading = await page.locator('#korea h2').boundingBox();
    const search = await page.locator('.sbox').boundingBox();
    expect(heading && search && heading.y >= search.y + search.height - 1).toBe(true);
});

test('# 付きの URL で直接開いても、一覧の国を押しても、その国の見出しが検索欄のすぐ下に来る', async ({ page }) => {
    // 目的の国より前に、高さが見積もりと違う表を並べる
    await page.route('https://pmtiles.searoute.info/lightweight/seaRoute_overseas.json', (route) => route.fulfill({
        json: {
            records: ['AU', 'FJ', 'NC', 'NZ', 'TO', 'WS'].flatMap((country) => Array.from({ length: 60 }, (_, index) => ({
                routeId: `${country}${String(index).padStart(6, '0')}`,
                businessName: 'Line',
                routeName: 'とても長い航路名の港～'.repeat(12),
            }))),
        },
    }));
    const headingTop = () => page.evaluate(() => {
        const heading = document.querySelector('#country-nz h2')?.parentElement?.getBoundingClientRect().top ?? NaN;
        return Math.round(heading - (document.querySelector('.sbox')?.getBoundingClientRect().bottom ?? NaN));
    });
    await page.goto('/overseasRouteList/oceania.html#country-nz');
    await expect.poll(headingTop).toBe(0);
    await page.waitForTimeout(1200);
    expect(await headingTop()).toBe(0);

    await page.evaluate(() => { scrollTo(0, 0); history.replaceState(null, '', location.pathname); });
    await page.getByRole('navigation', { name: 'オセアニアの国' }).getByRole('link', { name: /^ニュージーランド/ }).click();
    await page.waitForTimeout(1200);
    expect(await headingTop()).toBe(0);

    // 自分で動かしたあとは引き戻さない
    const before = await page.evaluate(() => scrollY);
    await page.mouse.wheel(0, 500);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before + 400);
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(before + 400);
});
