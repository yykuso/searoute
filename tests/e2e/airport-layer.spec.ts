import { test, expect, type Page } from '@playwright/test';

// Service Worker 経由の fetch は page.route で差し替えられないため無効化する
test.use({ serviceWorkers: 'block', viewport: { width: 1200, height: 800 } });
// 背景地図の読み込みを何度か待つ
test.setTimeout(90_000);

const DATA_URL = 'https://air-routes.searoute.info';
const AIRPORTS = [
    { id: 'RJTT', iata: 'HND', name: 'Haneda', nameJa: '東京国際空港', country: 'JP', routeCount: 3, at: [139.781, 35.553] },
    // 羽田より路線が多い、すぐ隣の空港。名前が羽田の印を隠さないことを確かめる
    { id: 'RJAA', iata: 'NRT', name: 'Narita', nameJa: '成田国際空港', country: 'JP', routeCount: 9, at: [140.386, 35.765] },
    { id: 'RJCC', iata: 'CTS', name: 'New Chitose', nameJa: '新千歳空港', country: 'JP', routeCount: 1, at: [141.692, 42.775] },
    { id: 'RKSI', iata: 'ICN', name: 'Incheon', nameJa: '仁川国際空港', country: 'KR', routeCount: 1, at: [126.451, 37.469] },
    { id: 'KLAX', iata: 'LAX', name: 'Los Angeles', nameJa: 'ロサンゼルス国際空港', country: 'US', routeCount: 1, at: [-118.408, 33.942] },
];
const at = (airportId: string) => AIRPORTS.find(({ id }) => id === airportId)!.at;
const airports = {
    type: 'FeatureCollection',
    features: AIRPORTS.map(({ at, ...airport }) => ({ type: 'Feature', properties: { ...airport, icao: airport.id }, geometry: { type: 'Point', coordinates: at } })),
};
const routes = {
    type: 'FeatureCollection',
    features: ['RJCC', 'RKSI', 'KLAX'].map((to) => ({
        type: 'Feature',
        properties: { from: 'RJTT', to, airlines: [{ name: 'Japan Airlines', nameJa: '日本航空', seasonal: false }], source: 'wikipedia', bothSides: true },
        geometry: { type: 'LineString', coordinates: [AIRPORTS[0].at, at(to)] },
    })),
};

async function openMap(page: Page, { routesStatus = 200, center = AIRPORTS[0].at } = {}) {
    const state = { routesStatus, airportRequests: 0, routeRequests: 0 };
    await page.route(`${DATA_URL}/airports.geojson`, (route) => { state.airportRequests++; return route.fulfill({ json: airports }); });
    await page.route(`${DATA_URL}/routes.geojson`, (route) => { state.routeRequests++; return route.fulfill({ status: state.routesStatus, json: routes }); });
    await page.route(`${DATA_URL}/meta.json`, (route) => route.fulfill({ json: { updated: '2026-12-24' } }));
    await page.context().addCookies(Object.entries({ cookieConsent: 'closed', mapCenter: JSON.stringify(center), mapZoom: '5' })
        .map(([name, value]) => ({ name, value: encodeURIComponent(value), url: 'http://127.0.0.1:4173' })));
    await page.goto('/index.html');
    await expect(page.locator('#route-filter-control')).toBeVisible({ timeout: 30_000 });
    return state;
}

/** 地図の画像から、空港の印の紫・名前の濃い紫・背景に重なった弧（国内線は紫、国際線はオレンジ）の点を数える */
async function countColors(page: Page): Promise<{ marker: number; label: number; domestic: number; international: number }> {
    const image = (await page.locator('#map').screenshot()).toString('base64');
    return page.evaluate(async (data) => {
        const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
        const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')!;
        context.drawImage(bitmap, 0, 0);
        const { data: pixels } = context.getImageData(0, 0, bitmap.width, bitmap.height);
        let marker = 0;
        let label = 0;
        let domestic = 0;
        let international = 0;
        for (let i = 0; i < pixels.length; i += 4) {
            const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]];
            if (Math.abs(r - 124) < 8 && Math.abs(g - 58) < 8 && Math.abs(b - 237) < 8) marker++;
            else if (b < 215 && b - g > 45 && r - g > 10 && b > r) label++;
            else if (b > 200 && b - g > 60 && r - g > 15) domestic++;
            // 海の水色に重なったオレンジ。道路の薄いオレンジは青が残るので外れる
            else if (r > 190 && r - g > 60 && g > b && b < 130) international++;
        }
        return { marker, label, domestic, international };
    }, image);
}

async function toggleAirports(page: Page, on: boolean) {
    const control = page.locator('#route-filter-control');
    await control.getByRole('button', { name: '航路の表示切り替え' }).click();
    await page.locator('[id="geojson_airport"]').setChecked(on);
    await control.getByRole('button', { name: '閉じる' }).click();
    await expect(control.locator('.map-panel-list')).toBeHidden();
}

const markers = async (page: Page) => (await countColors(page)).marker;
const arcs = async (page: Page) => (await countColors(page));

/** 地図の中央（最初は羽田）を、ドロワーが開くまで押す */
async function clickCenter(page: Page, title: string) {
    const box = (await page.locator('#map').boundingBox())!;
    await expect(async () => {
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
        await expect(page.locator('#detail-drawer-title')).toContainText(title, { timeout: 1_000 });
    }).toPass({ timeout: 20_000 });
}

test('空港を選ぶと路線の弧と行き先を出し、背景地図を替えても残り、レイヤーを切ると消える', async ({ page }) => {
    // 替え先の背景地図は無地にする（外のサーバーのタイルが届かないと、レイヤーの切り替えが待たされる）
    await page.route('https://tile.openstreetmap.jp/**', (route) => (route.request().url().endsWith('style.json')
        ? route.fulfill({ json: { version: 8, glyphs: 'https://tile.openstreetmap.jp/fonts/{fontstack}/{range}.pbf', sources: {}, layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#c0daf2' } }] } })
        : route.fulfill({ status: 404 })));
    const state = await openMap(page);
    expect(state.airportRequests).toBe(0);
    expect(await markers(page)).toBe(0);

    await toggleAirports(page, true);
    await expect.poll(() => markers(page), { timeout: 20_000 }).toBeGreaterThan(30);
    expect(state.routeRequests).toBe(0);
    await expect.poll(async () => (await countColors(page)).label).toBeGreaterThan(20);
    const before = await arcs(page);

    await clickCenter(page, '東京国際空港');
    const content = page.locator('#detail-drawer-content');
    await expect(content).toContainText('国内線（1）');
    await expect(content).toContainText('国際線（2）');
    await expect.poll(async () => (await arcs(page)).domestic).toBeGreaterThan(before.domestic + 200);
    await expect.poll(async () => (await arcs(page)).international).toBeGreaterThan(before.international + 200);

    const baseControl = page.locator('#layers-control');
    await baseControl.getByRole('button', { name: '地図の表示切り替え' }).click();
    await page.locator('[id="OSM Bright"]').check();
    await baseControl.getByRole('button', { name: '閉じる' }).click();
    await expect(baseControl.locator('.map-panel-list')).toBeHidden();
    await expect.poll(() => markers(page), { timeout: 20_000 }).toBeGreaterThan(30);
    await expect.poll(async () => (await arcs(page)).domestic, { timeout: 20_000 }).toBeGreaterThan(200);
    await expect.poll(async () => (await arcs(page)).international, { timeout: 20_000 }).toBeGreaterThan(200);

    await toggleAirports(page, false);
    // 切り替えは前の切り替えの読み込みが終わってから効く
    await expect.poll(() => markers(page), { timeout: 20_000 }).toBe(0);
    await expect(page.locator('#detail-drawer')).not.toBeInViewport();
});

test('行き先を押すと、その空港へ移って選び直す', async ({ page }) => {
    await openMap(page);
    await toggleAirports(page, true);
    await expect.poll(() => markers(page), { timeout: 20_000 }).toBeGreaterThan(30);
    await clickCenter(page, '東京国際空港');
    await page.getByRole('button', { name: '国際線（2）' }).click();
    await page.getByRole('button', { name: /ロサンゼルス国際空港/ }).click();
    await expect(page.locator('#detail-drawer-title')).toContainText('ロサンゼルス国際空港');
    await expect(page.locator('#detail-drawer-content')).toContainText('国際線（1）');
    await expect.poll(async () => {
        const cookie = (await page.context().cookies()).find(({ name }) => name === 'mapCenter');
        // 左のドロワーを避けて中央を寄せるので、数度ずれる
        return Math.abs(JSON.parse(decodeURIComponent(cookie!.value))[0] - at('KLAX')[0]);
    }, { timeout: 15_000 }).toBeLessThan(6);
});

test('路線を読み込めないときは知らせ、もう一度選ぶと読み直す', async ({ page }) => {
    const state = await openMap(page, { routesStatus: 500 });
    await toggleAirports(page, true);
    await expect.poll(() => markers(page), { timeout: 20_000 }).toBeGreaterThan(30);
    await clickCenter(page, '東京国際空港');
    const content = page.locator('#detail-drawer-content');
    await expect(content).toContainText('路線を読み込めませんでした', { timeout: 15_000 });

    state.routesStatus = 200;
    await clickCenter(page, '東京国際空港');
    await expect(content).toContainText('国内線（1）', { timeout: 15_000 });
});
