import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RouteTableState } from '../../src/application/viewModels/routeListViewModel';
import { normalizeRoutePages } from '../../src/domain/routePage';
import {
    assertRouteListHasDetailPages, loadPrerenderRoutePages, loadPrerenderRouteTables, renderOverseasRegionPages, renderPages, renderRouteDetailPages,
} from '../../src/entrypoints/prerender';
import { ROUTE_LIST_TABLE_CONFIGS } from '../../src/entrypoints/routeListServices';

const BUILD_NUMBER = 'abc1234';

function prerendered(fileName: string): Document {
    const html = renderPages(BUILD_NUMBER)[fileName].app;
    return new JSDOM(`<!DOCTYPE html><body><div id="app">${html}</div></body>`).window.document;
}

const ids = (document: Document) => [...document.querySelectorAll('[id]')].map((element) => element.id).filter((id) => id !== 'app');

describe('プリレンダリング結果の骨組み（スクリプト・CSS・E2E が参照する要素）', () => {
    it('index.html: 地図・詳細ドロワー・右クリックメニュー・Cookie バナーの要素（ID）を持つ', () => {
        expect(ids(prerendered('index.html'))).toEqual([
            'loading', 'map',
            'detail-drawer', 'sidebar-grip', 'detail-drawer-title', 'detail-drawer-share-btn', 'detail-drawer-close-btn', 'detail-drawer-content',
            'context-menu', 'context-copy-btn', 'context-gmap-btn',
            'cookie-banner', 'cookie-close-btn',
        ]);
    });

    it('index.html: 共通ヘッダー（サイト名の h1・マップを現在地にしたナビ）を持ち、ハンバーガーメニューとサイト情報モーダルは無い', () => {
        const current = prerendered('index.html');
        expect(current.querySelector('header h1')?.textContent).toBe('おでかけ航路マップ');
        expect(current.querySelectorAll('h1')).toHaveLength(1);
        const links = [...current.querySelectorAll('header nav[aria-label="メイン"] a')];
        expect(links.map((element) => element.getAttribute('href'))).toEqual(['./', './routeList', './port/', './about']);
        expect(current.querySelector('header nav[aria-label="メイン"] a[aria-current="page"]')?.getAttribute('href')).toBe('./');
        expect(current.getElementById('info-window')).toBeNull();
        expect(current.getElementById('hamburger-control')).toBeNull();
    });

    it('index.html: 詳細ドロワーと右クリックメニューは初期非表示、Cookie バナーは表示（表示は head のスクリプトと CSS が決める）', () => {
        const current = prerendered('index.html');
        for (const id of ['detail-drawer', 'context-menu']) {
            expect((current.getElementById(id) as HTMLElement).style.display, id).toBe('none');
        }
        const banner = current.getElementById('cookie-banner') as HTMLElement;
        expect(banner.style.display).toBe('');
        expect(banner.getAttribute('role')).toBe('note');
        expect(banner.getAttribute('aria-label')).toBe('Cookieの利用について');
    });

    it.each([
        ['routeList.html', 'domestic', 'sea-route-table:route-id,business-name,route-name,info,ship-name,url', '/routeList'],
        ['internationalRouteList.html', 'international', 'international-sea-route-table:route-id,business-name,route-name,information,ship-name,url', '/internationalRouteList'],
    ])('%s: 種類のタブ・検索欄と、その種類の表だけを持つ', (fileName, headingId, tableHeader, path) => {
        const current = prerendered(fileName);
        expect(ids(current)).toEqual(['searchbox', 'search-message', headingId]);
        expect(current.getElementById('searchbox')?.getAttribute('placeholder')).toBe('検索キーワードを入力');
        expect([...current.querySelectorAll('table')].map((table) => (
            `${table.className}:${[...table.querySelectorAll('th')].map((th) => th.className).join(',')}`
        ))).toEqual([tableHeader]);
        const tabs = [...current.querySelectorAll('nav[aria-label="航路の種類"] a')];
        expect(tabs.map((tab) => [tab.textContent, tab.getAttribute('href')])).toEqual([
            ['日本国内', '/routeList'], ['海外国内', '/overseasRouteList'], ['国際航路', '/internationalRouteList'],
        ]);
        expect(tabs.filter((tab) => tab.hasAttribute('aria-current')).map((tab) => tab.getAttribute('href'))).toEqual([path]);
    });
});

describe('航路データ付きプリレンダリング', () => {
    const tables: RouteTableState[] = [{
        selector: '.sea-route-table tbody',
        sourceId: 'geojson_sea_route',
        rows: [{ routeId: '2', businessName: 'ハートランドフェリー', routeName: '稚内～利尻' }],
        visibleColumns: ['routeId', 'businessName', 'routeName'],
    }];

    it('routeList.html に航路名・スナップショット・JSON-LD が入る', () => {
        const page = renderPages(BUILD_NUMBER, tables)['routeList.html'];
        expect(page.app).toContain('稚内～利尻');
        expect(page.bodyEnd).toContain('id="route-list-data"');
        expect(page.head).toContain('ItemList');
    });

    const overseasTables = (routeIds: string[]): RouteTableState[] => [...tables, {
        selector: '.overseas-sea-route-table tbody',
        sourceId: 'geojson_overseas_sea_route',
        rows: routeIds.map((routeId) => ({ routeId, businessName: 'X', routeName: routeId })),
        visibleColumns: ['routeId', 'businessName', 'routeName'],
    }];
    const parse = (html: string) => new JSDOM(`<!DOCTYPE html><body>${html}</body>`).window.document;

    it('overseasRouteList.html: 地域と国だけを並べ、国は地域のページのその国の表へリンクする（航路の表は載せない）', () => {
        const pages = renderPages(BUILD_NUMBER, overseasTables(['AU010101', 'KR010101', 'KR010102', 'TW010101']));
        const page = pages['overseasRouteList.html'];
        expect(page.head).toBeUndefined();
        expect(page.bodyEnd).not.toContain('"businessName":');
        expect(JSON.stringify(pages['routeList.html'])).not.toContain('KR010101');
        const document = parse(page.app);
        expect(document.querySelector('table')).toBeNull();
        expect(document.querySelector('.route-list-intro')?.textContent).toContain('掲載航路数：3の国・地域、4件。');
        expect([...document.querySelectorAll('section[id]')].map((section) => [
            section.id, section.querySelector('h2 a')?.getAttribute('href'),
            [...section.querySelectorAll('nav a')].map((a) => [a.textContent, a.getAttribute('href')]),
        ])).toEqual([
            ['asia', '/overseasRouteList/asia', [['韓国 2', '/overseasRouteList/asia#korea'], ['台湾 1', '/overseasRouteList/asia#country-tw']]],
            ['oceania', '/overseasRouteList/oceania', [['オーストラリア 1', '/overseasRouteList/oceania#country-au']]],
        ]);
    });

    it('海外の地域のページ: 航路のある地域だけ作り、その地域の国ごとの表・head・スナップショットを持つ', () => {
        const pages = renderOverseasRegionPages(overseasTables(['AU010101', 'KR010101', 'KR010102', 'TW010101']));
        expect(pages.map(({ fileName, path }) => [fileName, path])).toEqual([
            ['overseasRouteList/asia.html', '/overseasRouteList/asia'], ['overseasRouteList/oceania.html', '/overseasRouteList/oceania'],
        ]);
        const { page } = pages[0];
        expect(page.head).toContain('<title>アジアの国内フェリー・旅客船 航路一覧 | おでかけ航路マップ</title>');
        expect(page.head).toContain('<link rel="canonical" href="https://searoute.info/overseasRouteList/asia">');
        expect(page.head).toContain('アジア（韓国・台湾）の国内を結ぶ');
        expect(page.head).toContain('/route/KR010101/');
        expect(page.bodyEnd).toContain('KR010101');
        expect(JSON.stringify(page)).not.toContain('AU010101');
        expect(parse(page.bodyEnd ?? '').getElementById('overseas-regions')?.textContent).toBe('["asia","oceania"]');
        const document = parse(page.app);
        expect([...document.querySelectorAll('.overseas-country')].map((section) => [
            section.id, section.querySelector('h2')?.textContent, section.querySelectorAll('tbody tr').length,
        ])).toEqual([['korea', '韓国（2）', 2], ['country-tw', '台湾（1）', 1]]);
        expect([...document.querySelectorAll('nav[aria-label="海外の地域"] a')].map((a) => [a.getAttribute('href'), a.getAttribute('aria-current')])).toEqual([
            ['/overseasRouteList/asia', 'page'], ['/overseasRouteList/oceania', null],
        ]);
    });

    it('海外の地域のページ: データが無ければ全地域を作り（ブラウザで読み込む）、地域の決まっていない国があれば throw する', () => {
        const pages = renderOverseasRegionPages();
        expect(pages).toHaveLength(6);
        expect(pages[0].page.bodyEnd).not.toContain('overseas-regions');
        expect(() => renderOverseasRegionPages(overseasTables(['ZZ010101']))).toThrow(/ZZ/);
    });

    it('routeList.html の h1 と導入文に検索語と掲載航路数が入る', () => {
        const page = renderPages(BUILD_NUMBER, tables)['routeList.html'];
        const document = new JSDOM(`<!DOCTYPE html><body>${page.app}</body>`).window.document;
        expect(document.querySelector('h1')?.textContent).toBe('フェリー・旅客船 航路一覧');
        const intro = document.querySelector('.route-list-intro')?.textContent ?? '';
        expect(intro).toContain('フェリー・旅客船・高速船');
        expect(intro).toContain('掲載航路数：国内航路 1件。');
        expect(intro).toContain('航路名を選ぶと、航路の詳細ページで地図・運航頻度・時刻表（運航事業者の公式サイト）へのリンクを確認できます。');
    });

    it('routeList.html の航路名リンクと JSON-LD の url は航路詳細ページ', () => {
        const page = renderPages(BUILD_NUMBER, tables)['routeList.html'];
        const document = new JSDOM(`<!DOCTYPE html><body>${page.app}</body>`).window.document;
        expect(document.querySelector('td[data-column="routeName"] a')?.getAttribute('href')).toBe('/route/2/');
        expect(page.head).toContain('"url":"https://searoute.info/route/2/"');
    });

    it('assertRouteListHasDetailPages: 一覧の routeId が routePages に無ければ throw する', () => {
        expect(() => assertRouteListHasDetailPages(tables, [{ routeId: '3', layer: 'seaRoute', ports: [] }]))
            .toThrow(/2/);
        expect(() => assertRouteListHasDetailPages(tables, [{ routeId: '2', layer: 'seaRoute', ports: [] }])).not.toThrow();
    });

    it('データが空なら掲載航路数を出さない', () => {
        const page = renderPages(BUILD_NUMBER, [])['routeList.html'];
        expect(page.app).not.toContain('掲載航路数');
    });

    it('データが空なら head とスナップショットを付けない（bodyEnd は Cookie バナーだけ）', () => {
        const page = renderPages(BUILD_NUMBER, [])['routeList.html'];
        expect(page.head).toBeUndefined();
        const document = new JSDOM(`<!DOCTYPE html><body>${page.bodyEnd}</body>`).window.document;
        expect(document.body.children).toHaveLength(1);
        expect(document.getElementById('cookie-banner')).not.toBeNull();
    });

    it('routeList.html の bodyEnd はスナップショットの後ろに Cookie バナーを置く', () => {
        const page = renderPages(BUILD_NUMBER, tables)['routeList.html'];
        const document = new JSDOM(`<!DOCTYPE html><body>${page.bodyEnd}</body>`).window.document;
        expect(document.body.lastElementChild?.id).toBe('cookie-banner');
        expect(document.querySelectorAll('script')).toHaveLength(1);
    });
});

describe('Cookie バナーとプライバシーポリシーページ', () => {
    function bannerOf(bodyEnd: string | undefined) {
        return new JSDOM(`<!DOCTYPE html><body>${bodyEnd ?? ''}</body>`).window.document.getElementById('cookie-banner');
    }

    it('地図以外のページの body 末尾に、/privacy へリンクする Cookie バナーを置く（地図ページは React のバナーなので付けない）', () => {
        const pages = renderPages(BUILD_NUMBER);
        expect(pages['index.html'].bodyEnd).toBeUndefined();
        for (const fileName of ['routeList.html', 'privacy.html', 'about.html', 'guide.html', 'data.html', 'terms.html', 'contact.html']) {
            const banner = bannerOf(pages[fileName].bodyEnd);
            expect(banner?.textContent, fileName).toContain('このバナーを閉じると、Cookieの利用に同意いただいたものとみなします。');
            expect(banner?.querySelector('a')?.getAttribute('href'), fileName).toBe('/privacy');
            expect(banner?.querySelector('#cookie-close-btn'), fileName).not.toBeNull();
        }
    });

    it.each([
        ['about.html', 'サイト情報', ['このサイトについて', 'できること', 'お問い合わせ', '運営者', '関連ページ']],
        ['data.html', 'データ・ライセンス', ['掲載している航路', 'データの作り方', '航路・港データの利用', '空港・航空路線データ', '背景地図', '画像', 'アイコン', 'ソースコード', 'データの修正依頼']],
        ['terms.html', '利用規約', ['適用', '掲載情報について', '禁止事項', '著作権とデータの利用', '外部リンク・外部サービス', '免責事項', 'サービスの変更・終了', '規約の変更', '準拠法', 'お問い合わせ']],
        ['contact.html', 'お問い合わせ', []],
        ['privacy.html', 'プライバシーポリシー', ['Cookieの利用について', 'Googleアナリティクス', '外部サービスへの情報送信', '個人情報の取り扱い', '運営者・お問い合わせ', '改定']],
    ])('%s: h1 → h2 の見出しと、案内ページへリンクするフッターを持つ', (fileName, title, headings) => {
        const document = prerendered(fileName);
        expect([...document.querySelectorAll('h1')].map((heading) => heading.textContent)).toEqual([title]);
        expect([...document.querySelectorAll('h2')].map((heading) => heading.textContent)).toEqual(headings);
        expect(document.querySelector('h3')).toBeNull();
        expect([...document.querySelectorAll('footer a')].map((link) => link.getAttribute('href'))).toEqual([
            '/about', '/guide', '/data', '/terms', '/privacy', '/contact',
        ]);
        expect(document.querySelector('footer')?.textContent).toContain('おでかけ航路マップ © ゎぃゎぃ（@yy_kuso）');
    });

    it('どのページにも Google フォームへのリンクが無く、お問い合わせは同じタブで開く', () => {
        for (const [fileName, page] of Object.entries(renderPages(BUILD_NUMBER))) {
            expect(page.app, fileName).not.toContain('forms.gle');
        }
        for (const fileName of ['routeList.html', 'about.html', 'data.html', 'terms.html', 'privacy.html']) {
            const links = [...prerendered(fileName).querySelectorAll('a[href="/contact"]')];
            expect(links.length, fileName).toBeGreaterThan(1);
            expect(links.some((link) => link.hasAttribute('target')), fileName).toBe(false);
        }
    });

    it('about.html はヘッダーの現在地になり、data.html はビルド番号を持つ', () => {
        expect(prerendered('about.html').querySelector('header nav[aria-label="メイン"] a[aria-current="page"]')?.getAttribute('href')).toBe('/about');
        expect(prerendered('data.html').getElementById('site-build-number')?.textContent).toBe(BUILD_NUMBER);
    });
});

describe('ご利用方法ページ', () => {
    it('h1 → h2 → h3（端末ごとの手順）の見出しと、案内ページへリンクするフッターを持つ', () => {
        const document = prerendered('guide.html');
        expect([...document.querySelectorAll('h1')].map((heading) => heading.textContent)).toEqual(['ご利用方法']);
        expect([...document.querySelectorAll('h2')].map((heading) => heading.textContent)).toEqual([
            '航路の情報を見る', '航路を共有する', '表示する航路を選ぶ', '背景の地図を切り替える', '地域や国へ移動する', '地点の住所・座標を調べる', 'アプリとして使う（ホーム画面に追加）',
        ]);
        expect([...document.querySelectorAll('h3')].map((heading) => heading.textContent)).toEqual([
            'iPhone・iPad（Safari）', 'Android（Chrome）', 'パソコン（Chrome・Edge）', 'Mac（Safari）',
        ]);
        expect([...document.querySelectorAll('footer a')].map((link) => link.getAttribute('href'))).toEqual([
            '/about', '/guide', '/data', '/terms', '/privacy', '/contact',
        ]);
    });

    it('サイト情報の「できること」からご利用方法へリンクする', () => {
        expect(prerendered('about.html').querySelector('main a[href="/guide"]')?.textContent).toBe('ご利用方法');
    });
});

describe('パンくずリスト', () => {
    it.each([
        ['routeList.html', '航路一覧'],
        ['privacy.html', 'プライバシーポリシー'],
        ['about.html', 'サイト情報'],
        ['guide.html', 'ご利用方法'],
        ['data.html', 'データ・ライセンス'],
        ['terms.html', '利用規約'],
        ['contact.html', 'お問い合わせ'],
    ])('%s: トップへのリンクと現在のページ名を持つ（地図画面には付けない）', (fileName, current) => {
        const document = prerendered(fileName);
        const nav = document.querySelector('nav[aria-label="パンくずリスト"]');
        expect([...(nav?.querySelectorAll('a') ?? [])].map((element) => element.getAttribute('href'))).toEqual(['/']);
        expect(nav?.querySelector('[aria-current="page"]')?.textContent).toBe(current);
        expect(prerendered('index.html').querySelector('nav[aria-label="パンくずリスト"]')).toBeNull();
    });
});

describe('loadPrerenderRouteTables', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('全テーブルの dataPath を ?v= 付き・タイムアウト付きで取得する', async () => {
        const fetchMock = vi.fn(async () => new Response(JSON.stringify([{ routeId: '1', businessName: 'B', routeName: 'R' }])));
        vi.stubGlobal('fetch', fetchMock);
        const tables = await loadPrerenderRouteTables();
        expect(tables).toHaveLength(ROUTE_LIST_TABLE_CONFIGS.length);
        const calls = fetchMock.mock.calls as unknown as [string, RequestInit | undefined][];
        expect(calls).toHaveLength(ROUTE_LIST_TABLE_CONFIGS.length);
        for (const config of ROUTE_LIST_TABLE_CONFIGS) {
            const call = calls.find(([url]) => url.startsWith(`${config.dataPath}?v=`));
            expect(call, config.dataPath).toBeDefined();
            expect(call![1]?.signal).toBeInstanceOf(AbortSignal);
        }
    });
});

describe('航路詳細ページのプリレンダリング', () => {
    const records = normalizeRoutePages(JSON.parse(readFileSync(fileURLToPath(new URL('../fixtures/routePages.json', import.meta.url)), 'utf8')));

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('renderRouteDetailPages: 航路ごとに route/<id>/index.html を返し、本文に h1・head に canonical が入る', () => {
        const pages = renderRouteDetailPages(records);
        expect(pages.map(({ fileName }) => fileName)).toEqual([
            'route/10101/index.html',
            'route/10102/index.html',
            'route/KR010101/index.html',
        ]);
        const { page } = pages[0];
        const document = new JSDOM(`<!DOCTYPE html><body>${page.app}</body>`).window.document;
        expect(document.querySelector('h1')?.textContent).toContain('稚内～利礼島（鴛泊）～礼文（香深）');
        expect(page.head).toContain('<link rel="canonical" href="https://searoute.info/route/10101/">');
        // 同じ事業者の他航路（10102）へのリンクが入る
        expect(page.app).toContain('href="/route/10102/"');
        // フッターと body 末尾の Cookie バナーからプライバシーポリシーへリンクする
        expect(document.querySelector('footer a[href="/privacy"]')).not.toBeNull();
        expect(page.bodyEnd).toContain('id="cookie-banner"');
    });

    it('renderRouteDetailPages: 港ページがある地名へのリンクを入れ、ページなし・別の航路の地名は入れない', () => {
        const places = [
            { placeId: 'wakkanai-hokkaido', name: '稚内', kind: 'town' as const, region: '01', featured: true, hasPage: true, routeIds: ['10101', '10102'] },
            { placeId: 'rishirito-hokkaido', name: '利尻島', kind: 'island' as const, region: '01', featured: true, hasPage: false, routeIds: ['10101'] },
            { placeId: 'rebunto-hokkaido', name: '礼文島', kind: 'island' as const, region: '01', featured: true, hasPage: true, routeIds: ['10102'] },
        ];
        const [first] = renderRouteDetailPages(records, places);
        expect(first.page.app).toContain('href="/port/wakkanai-hokkaido/"');
        expect(first.page.app).not.toContain('/port/rishirito-hokkaido/');
        expect(first.page.app).not.toContain('/port/rebunto-hokkaido/');
        expect(renderRouteDetailPages(records)[0].page.app).not.toContain('/port/wakkanai-hokkaido/');
    });

    it('loadPrerenderRoutePages: routePages.json を ?v= 付き・タイムアウト付きで取得する', async () => {
        const fetchMock = vi.fn(async () => new Response(readFileSync(fileURLToPath(new URL('../fixtures/routePages.json', import.meta.url)), 'utf8')));
        vi.stubGlobal('fetch', fetchMock);
        const loaded = await loadPrerenderRoutePages();
        expect(loaded).toHaveLength(3);
        const [url, init] = (fetchMock.mock.calls as unknown as [string, RequestInit | undefined][])[0];
        expect(url).toContain('/lightweight/routePages.json?v=');
        expect(init?.signal).toBeInstanceOf(AbortSignal);
    });

    it('loadPrerenderRoutePages: 取得に失敗したら reject する', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => new Response('not found', { status: 404 })));
        await expect(loadPrerenderRoutePages()).rejects.toThrow();
    });
});
