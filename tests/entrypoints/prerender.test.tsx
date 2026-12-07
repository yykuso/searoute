import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RouteTableState } from '../../src/application/viewModels/routeListViewModel';
import { normalizeRoutePages } from '../../src/domain/routePage';
import {
    assertRouteListHasDetailPages, loadPrerenderRoutePages, loadPrerenderRouteTables, renderPages, renderRouteDetailPages,
} from '../../src/entrypoints/prerender';
import { ROUTE_LIST_TABLE_CONFIGS } from '../../src/entrypoints/routeListServices';

// 旧版（develop ブランチの Vanilla JS 版）の HTML。body の静的マークアップをプリレンダリング結果と比較する
const fixtureDir = fileURLToPath(new URL('../fixtures/legacy/', import.meta.url));
const BUILD_NUMBER = 'abc1234';

function legacyBody(fileName: string): Document {
    const { document } = new JSDOM(readFileSync(`${fixtureDir}${fileName}`, 'utf8')).window;
    document.querySelectorAll('script, noscript').forEach((element) => element.remove());
    return document;
}

function prerendered(fileName: string): Document {
    const html = renderPages(BUILD_NUMBER)[fileName].app;
    return new JSDOM(`<!DOCTYPE html><body><div id="app">${html}</div></body>`).window.document;
}

/** 表示上の差が出ない空白を無視して比較する */
const compact = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, '');

/** サイト内リンクは .html なし（Cloudflare Pages の正規形）に変えたので、旧版の href を同じ形に読み替える */
function normalizeLegacyLinks(document: Document): Document {
    document.querySelectorAll('a[href]').forEach((element) => {
        const href = element.getAttribute('href') ?? '';
        element.setAttribute('href', href.replace(/^\.\/routeList\.html$/, './routeList').replace(/^(\.\/)?index\.html(?=\?|$)/, './'));
    });
    return document;
}

function collect(document: Document) {
    const root = document.body;
    return {
        ids: [...root.querySelectorAll('[id]')].map((element) => element.id).filter((id) => id !== 'app'),
        headings: [...root.querySelectorAll('h1, h2, h3')].map((element) => `${element.tagName}:${compact(element.textContent)}`),
        links: [...root.querySelectorAll('a[href]')].map((element) => `${element.getAttribute('href')}|${element.getAttribute('target') ?? ''}|${element.getAttribute('rel') ?? ''}`),
        buttons: [...root.querySelectorAll('button')].map((element) => `${element.id}|${element.getAttribute('aria-label') ?? ''}|${compact(element.textContent)}`),
        text: compact(root.textContent),
    };
}

describe('プリレンダリング結果は旧版の静的 body と同等', () => {
    it('index.html: 同じ ID・見出し・リンク・ボタン・テキストを持つ（共通ヘッダーに置き換えた h1 とサイト情報モーダルを除く）', () => {
        const legacyDocument = normalizeLegacyLinks(legacyBody('index.html'));
        // サイト名の h1 は共通ヘッダーへ移し、サイト情報モーダルは /about ページに置き換えた
        legacyDocument.querySelector('h1')?.remove();
        legacyDocument.getElementById('info-window')?.remove();
        // プライバシーポリシーのモーダルは廃止し、Cookie バナーから /privacy へリンクする
        legacyDocument.getElementById('privacy-policy-window')?.remove();
        const legacyPrivacyButton = legacyDocument.getElementById('privacy-policy-open-btn');
        if (legacyPrivacyButton) legacyPrivacyButton.outerHTML = '<a href="/privacy">プライバシーポリシー</a>';
        const currentDocument = prerendered('index.html');
        currentDocument.querySelector('header')?.remove();
        const legacy = collect(legacyDocument);
        const current = collect(currentDocument);

        expect(current.ids).toEqual(legacy.ids);
        expect(current.headings).toEqual(legacy.headings);
        expect(current.links).toEqual(legacy.links);
        expect(current.buttons).toEqual(legacy.buttons);
        expect(current.text).toBe(legacy.text);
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

    it('index.html: 主要要素の属性（クラス・ARIA・初期非表示）を保つ', () => {
        const legacy = legacyBody('index.html');
        const current = prerendered('index.html');
        for (const id of ['detail-drawer', 'detail-drawer-content', 'context-menu', 'cookie-banner', 'detail-drawer-title', 'sidebar-grip']) {
            const before = legacy.getElementById(id) as HTMLElement;
            const after = current.getElementById(id) as HTMLElement;
            // 詳細ドロワー（PC の左サイドバー）は上端を共通ヘッダーの下にずらした
            const expectedClassName = id === 'detail-drawer'
                ? before.className.replace('md:top-0 ', 'md:top-[calc(var(--rl-header-h)+env(safe-area-inset-top))] ')
                : before.className;
            expect(after.className, id).toBe(expectedClassName);
            for (const attribute of ['role', 'aria-label', 'aria-modal', 'aria-labelledby', 'tabindex']) {
                expect(after.getAttribute(attribute), `${id} ${attribute}`).toBe(before.getAttribute(attribute));
            }
        }
        // 初期状態で非表示のもの（Cookie バナーは head のスクリプトと CSS で表示を決める）
        for (const id of ['detail-drawer', 'context-menu']) {
            expect((current.getElementById(id) as HTMLElement).style.display, id).toBe('none');
        }
    });

    it('routeList.html: ヘッダー・検索 UI・説明文・テーブル見出しが同じ（SEO 用に変えた h1 と導入文を除く）', () => {
        const legacyDocument = normalizeLegacyLinks(legacyBody('routeList.html'));
        // 検索・リセットボタンは入力即時の絞り込みに変えて廃止したので、旧版から取り除いて比較する
        legacyDocument.querySelectorAll('#searchbutton, #resetbutton').forEach((button) => button.remove());
        // お問い合わせは Google フォーム（新しいタブ）からサイト内の /contact に変えた
        const legacyForm = legacyDocument.querySelector('a[href^="https://forms.gle/"]');
        legacyForm?.setAttribute('href', '/contact');
        legacyForm?.removeAttribute('target');
        legacyForm?.removeAttribute('rel');
        if (legacyForm) legacyForm.textContent = 'お問い合わせフォーム';
        const legacy = collect(legacyDocument);
        const seoDocument = prerendered('routeList.html');
        // h1 の文言と導入文（.route-list-intro）は SEO 改善で意図的に変えたので、旧版の形に戻して比較する
        seoDocument.querySelector('.route-list-intro')?.remove();
        // 表へのジャンプ用チップ・凡例・h2 の id も新設なので、旧版との比較では取り除く
        seoDocument.querySelectorAll('nav[aria-label="航路の種類"], .route-legend').forEach((element) => element.remove());
        seoDocument.querySelectorAll('h2[id]').forEach((heading) => heading.removeAttribute('id'));
        // プライバシーポリシーへのリンクを置いたフッター・パンくずリストも新設
        seoDocument.querySelector('footer')?.remove();
        seoDocument.querySelector('nav[aria-label="パンくずリスト"]')?.remove();
        // ヘッダー右端のメニュー（サイトの案内ページへのリンク一覧）も新設
        seoDocument.querySelector('header details.site-menu')?.remove();
        // ヘッダーのサイト名（favicon 付き）はマップへのリンクにしたので、旧版と同じ文字だけの形に戻す
        const siteTitleLink = seoDocument.querySelector('header p a');
        siteTitleLink?.replaceWith(siteTitleLink.textContent ?? '');
        // ヘッダーのサイト情報（/about）・港一覧（/port/）へのリンクも新設
        seoDocument.querySelector('header nav[aria-label="メイン"] a[href$="about"]')?.closest('li')?.remove();
        seoDocument.querySelector('header nav[aria-label="メイン"] a[href$="port/"]')?.closest('li')?.remove();
        // ヘッダーのボタンのラベルは短くした（旧版は「航路一覧」）
        const routeListLabel = seoDocument.querySelector('header nav[aria-label="メイン"] a[href$="routeList"] span');
        if (routeListLabel) routeListLabel.textContent = '航路一覧';
        const h1 = seoDocument.querySelector('h1');
        if (h1) h1.textContent = '航路一覧';
        const current = collect(seoDocument);

        expect(current.ids).toEqual(legacy.ids);
        expect(current.headings).toEqual(legacy.headings);
        expect(current.links).toEqual(legacy.links);
        expect(current.buttons).toEqual(legacy.buttons);
        expect(current.text).toBe(legacy.text);

        const legacyTableDocument = legacyBody('routeList.html');
        const currentDocument = prerendered('routeList.html');
        const tableHeaders = (document: Document) => [...document.querySelectorAll('table')].map((table) => (
            `${table.className}:${[...table.querySelectorAll('th')].map((th) => th.className).join(',')}`
        ));
        expect(tableHeaders(currentDocument)).toEqual(tableHeaders(legacyTableDocument));
        expect(currentDocument.getElementById('searchbox')?.getAttribute('placeholder')).toBe('検索キーワードを入力');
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
        for (const fileName of ['routeList.html', 'privacy.html', 'about.html', 'data.html', 'terms.html', 'contact.html']) {
            const banner = bannerOf(pages[fileName].bodyEnd);
            expect(banner?.textContent, fileName).toContain('このバナーを閉じると、Cookieの利用に同意いただいたものとみなします。');
            expect(banner?.querySelector('a')?.getAttribute('href'), fileName).toBe('/privacy');
            expect(banner?.querySelector('#cookie-close-btn'), fileName).not.toBeNull();
        }
    });

    it.each([
        ['about.html', 'サイト情報', ['このサイトについて', 'できること', 'お問い合わせ', '運営者', '関連ページ']],
        ['data.html', 'データ・ライセンス', ['掲載している航路', 'データの作り方', '航路・港データの利用', '背景地図', '画像', 'アイコン', 'ソースコード', 'データの修正依頼']],
        ['terms.html', '利用規約', ['適用', '掲載情報について', '禁止事項', '著作権とデータの利用', '外部リンク・外部サービス', '免責事項', 'サービスの変更・終了', '規約の変更', '準拠法', 'お問い合わせ']],
        ['contact.html', 'お問い合わせ', []],
        ['privacy.html', 'プライバシーポリシー', ['Cookieの利用について', 'Googleアナリティクス', '外部サービスへの情報送信', '個人情報の取り扱い', '運営者・お問い合わせ', '改定']],
    ])('%s: h1 → h2 の見出しと、案内ページへリンクするフッターを持つ', (fileName, title, headings) => {
        const document = prerendered(fileName);
        expect([...document.querySelectorAll('h1')].map((heading) => heading.textContent)).toEqual([title]);
        expect([...document.querySelectorAll('h2')].map((heading) => heading.textContent)).toEqual(headings);
        expect(document.querySelector('h3')).toBeNull();
        expect([...document.querySelectorAll('footer a')].map((link) => link.getAttribute('href'))).toEqual([
            '/about', '/data', '/terms', '/privacy', '/contact',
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

describe('パンくずリスト', () => {
    it.each([
        ['routeList.html', '航路一覧'],
        ['privacy.html', 'プライバシーポリシー'],
        ['about.html', 'サイト情報'],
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
