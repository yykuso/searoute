import { createHash } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { createServer, defineConfig } from 'vite';
import type { Plugin } from 'vite';
import type * as Prerender from './src/entrypoints/prerender';
import type { RoutePageRecord } from './src/domain/routePage';

const root = fileURLToPath(new URL('.', import.meta.url));

// Cloudflare Pages のコミットSHA（先頭7桁）。ローカルでは 'local'
const BUILD_NUMBER = (process.env.CF_PAGES_COMMIT_SHA || process.env.VITE_BUILD_NUMBER || 'local').slice(0, 7);
const APP_ROOT = '<div id="app"></div>';
/** 各ページの雛形 HTML を置くフォルダー（ルートを散らかさないため）。ビルド成果物は dist 直下へ書き出す（flattenPagesOutput） */
const PAGES_DIR = 'pages';
const PAGES_ROOT = resolve(root, PAGES_DIR);
const ROUTE_DETAIL_TEMPLATE = 'routeDetail.html';
/** 港一覧・港ページの雛形（プリレンダリングで port/index.html・port/<placeId>/index.html に展開し、dist からは消す） */
const PORT_TEMPLATE = 'port.html';
/** 海外の地域ごとの航路一覧の雛形（プリレンダリングで overseasRouteList/<地域>.html に展開し、dist からは消す） */
const OVERSEAS_REGION_TEMPLATE = 'overseasRegion.html';
const ROUTE_HEAD_PLACEHOLDER = /<!-- searoute:route-head[\s\S]*?-->/;

/** 雛形にプリレンダリング結果を入れる（head は searoute:route-head の位置へ） */
function applyTemplatePage(template: string, page: Prerender.PrerenderedPage): string {
    return applyPrerenderedPage(template, { app: page.app, bodyEnd: page.bodyEnd })
        .replace(ROUTE_HEAD_PLACEHOLDER, () => page.head ?? '');
}

/** プリレンダリング結果を HTML へ埋め込む（<div id="app"> の中身・head 末尾・body 末尾） */
function applyPrerenderedPage(html: string, page: Prerender.PrerenderedPage): string {
    let output = html.replace(APP_ROOT, () => `<div id="app">${page.app}</div>`);
    if (page.head) output = output.replace('</head>', () => `${page.head}\n</head>`);
    if (page.bodyEnd) output = output.replace('</body>', () => `${page.bodyEnd}\n</body>`);
    return output;
}

/**
 * ビルド時プリレンダリング（SSG）
 * クライアントのビルド完了後に src/entrypoints/prerender.tsx を SSR で読み込み、
 * 各ページの React ツリーの HTML を dist/*.html の <div id="app"> へ埋め込む（クライアントは hydrateRoot で引き継ぐ）
 */
function prerenderPages(): Plugin {
    let outDir = resolve(root, 'dist');
    return {
        name: 'searoute-prerender',
        apply: 'build',
        configResolved(config) {
            outDir = resolve(config.root, config.build.outDir);
        },
        async closeBundle() {
            const server = await createServer({
                configFile: false,
                root,
                logLevel: 'error',
                appType: 'custom',
                server: { middlewareMode: true, hmr: false, ws: false },
                // 開発サーバーと同じ node_modules/.vite を使うと、起動中の開発サーバーの事前バンドルを作り直して壊す
                // （_jsxDEV is not a function・504 Outdated Optimize Dep）。SSR で読むだけなので別の置き場所にし、事前バンドルもしない
                cacheDir: resolve(root, 'node_modules/.vite-prerender'),
                optimizeDeps: { noDiscovery: true, include: [] },
                plugins: [react()],
            });
            try {
                const {
                    renderPages, renderRouteDetailPages, loadPrerenderRouteTables, loadPrerenderRoutePages, normalizeRoutePages, buildLlmsFullText,
                    assertRouteListHasDetailPages, buildSitemapXml, SITE_URL, renderPortPages, loadPrerenderPortPages, normalizePortPages,
                    renderOverseasRegionPages,
                } = await server.ssrLoadModule('/src/entrypoints/prerender.tsx') as typeof Prerender;
                // SEAROUTE_SKIP_ROUTE_DATA=1 のときは航路データを取得しない（E2E など）。取得失敗はビルド失敗にする
                const routeTables = process.env.SEAROUTE_SKIP_ROUTE_DATA === '1' ? [] : await loadPrerenderRouteTables();
                const pages = renderPages(BUILD_NUMBER, routeTables);
                for (const [fileName, page] of Object.entries(pages)) {
                    const filePath = resolve(outDir, fileName);
                    const html = await readFile(filePath, 'utf8');
                    if (!html.includes(APP_ROOT)) {
                        throw new Error(`${fileName} に ${APP_ROOT} が見つかりません`);
                    }
                    await writeFile(filePath, applyPrerenderedPage(html, page));
                }

                // 海外の地域ごとの航路一覧
                const regionTemplatePath = resolve(outDir, OVERSEAS_REGION_TEMPLATE);
                const regionTemplate = await readFile(regionTemplatePath, 'utf8');
                if (!regionTemplate.includes(APP_ROOT) || !ROUTE_HEAD_PLACEHOLDER.test(regionTemplate)) {
                    throw new Error(`${OVERSEAS_REGION_TEMPLATE} に ${APP_ROOT} または searoute:route-head が見つかりません`);
                }
                const regionPages = renderOverseasRegionPages(routeTables);
                for (const { fileName, page } of regionPages) {
                    const filePath = resolve(outDir, fileName);
                    await mkdir(dirname(filePath), { recursive: true });
                    await writeFile(filePath, applyTemplatePage(regionTemplate, page));
                }
                await rm(regionTemplatePath);

                // 港ページのデータ（航路詳細ページから港ページへリンクするため、航路詳細より先に読む）
                const portPagesFile = process.env.SEAROUTE_PORT_PAGES_FILE;
                const portData = portPagesFile
                    ? normalizePortPages(JSON.parse(await readFile(resolve(root, portPagesFile), 'utf8')))
                    : process.env.SEAROUTE_SKIP_ROUTE_DATA === '1' ? normalizePortPages(null) : await loadPrerenderPortPages();

                // 航路詳細ページ：dist/routeDetail.html を雛形に route/<routeId>/index.html を書き出し、雛形は消す
                // SEAROUTE_ROUTE_PAGES_FILE（プロジェクトルートからの相対パス）があればそのファイル、SEAROUTE_SKIP_ROUTE_DATA=1 なら 0 件、
                // それ以外は配信元から取得する。取得失敗・routeId 重複はビルド失敗
                const routePagesFile = process.env.SEAROUTE_ROUTE_PAGES_FILE;
                const routePages = routePagesFile
                    ? normalizeRoutePages(JSON.parse(await readFile(resolve(root, routePagesFile), 'utf8')))
                    : process.env.SEAROUTE_SKIP_ROUTE_DATA === '1' ? [] : await loadPrerenderRoutePages();
                // 一覧の行に詳細ページが無いとリンク切れになるのでビルド失敗にする（一覧が空のときだけ検査しない。一覧があって routePages が 0 件ならビルド失敗）
                assertRouteListHasDetailPages(routeTables, routePages);
                const templatePath = resolve(outDir, ROUTE_DETAIL_TEMPLATE);
                const template = await readFile(templatePath, 'utf8');
                if (!template.includes(APP_ROOT) || !ROUTE_HEAD_PLACEHOLDER.test(template)) {
                    throw new Error(`${ROUTE_DETAIL_TEMPLATE} に ${APP_ROOT} または searoute:route-head が見つかりません`);
                }
                for (const { fileName, page } of renderRouteDetailPages(routePages, portData.places)) {
                    const filePath = resolve(outDir, fileName);
                    const html = applyPrerenderedPage(template, { app: page.app, bodyEnd: page.bodyEnd })
                        .replace(ROUTE_HEAD_PLACEHOLDER, () => page.head ?? '');
                    await mkdir(dirname(filePath), { recursive: true });
                    await writeFile(filePath, html);
                }
                await rm(templatePath);

                // 港一覧・港ページ：dist/port.html を雛形に port/index.html・port/<placeId>/index.html を書き出し、雛形は消す
                // SEAROUTE_PORT_PAGES_FILE があればそのファイル、SEAROUTE_SKIP_ROUTE_DATA=1 なら 0 件（港一覧だけ）、それ以外は配信元から取得する
                const portTemplatePath = resolve(outDir, PORT_TEMPLATE);
                const portTemplate = await readFile(portTemplatePath, 'utf8');
                if (!portTemplate.includes(APP_ROOT) || !ROUTE_HEAD_PLACEHOLDER.test(portTemplate)) {
                    throw new Error(`${PORT_TEMPLATE} に ${APP_ROOT} または searoute:route-head が見つかりません`);
                }
                const portPages = renderPortPages(portData, routePages);
                for (const { fileName, page } of portPages) {
                    const filePath = resolve(outDir, fileName);
                    await mkdir(dirname(filePath), { recursive: true });
                    await writeFile(filePath, applyTemplatePage(portTemplate, page));
                }
                await rm(portTemplatePath);

                // sitemap.xml（lastmod は航路詳細の情報確認日だけ。公開は本番のみで、それ以外は .cloudflare/build.sh が消す）
                await writeFile(resolve(outDir, 'sitemap.xml'), buildSitemapXml(Object.keys(pages), routePages, SITE_URL, [...regionPages, ...portPages].map(({ path }) => path)));
                if (routeTables.length > 0) {
                    await writeFile(resolve(outDir, 'llms-full.txt'), buildLlmsFullText(routeTables, SITE_URL, new Date().toISOString(), routePages));
                }
            } finally {
                await server.close();
            }
        },
    };
}

const ENTRY_CSS_PLACEHOLDER = /<!-- searoute:entry-css[\s\S]*?-->/;
/** 共通ヘッダーの高さのクラス。どのチャンクに Tailwind の CSS が入っているかを見分けるのに使う */
const HEADER_CSS_MARKER = String.raw`.h-\(--rl-header-h\)`;
const INJECTED_STYLESHEET = /[ \t]*<link rel="stylesheet" crossorigin href="(\/assets\/[^"]+\.css)">\n?/g;

/**
 * Vite が注入するスタイルシートを従来どおり非同期読み込み（media=print → all。JavaScript 無効時は noscript で通常読み込み）にし、
 * index.html のプレースホルダー位置（インライン style より前）へ移して旧来のカスケード順を保つ
 * 地図画面だけは、共通ヘッダーの CSS（Tailwind）を HTML に直接入れる。後から読むと、ヘッダーが崩れて見えてから動く（CLS）ため
 */
function asyncStylesheets(): Plugin {
    return {
        name: 'searoute-async-stylesheets',
        enforce: 'post',
        transformIndexHtml: {
            order: 'post',
            handler(html, { bundle, filename }) {
                const links: string[] = [];
                const isMapPage = resolve(filename) === resolve(PAGES_ROOT, 'index.html');
                let headerCssInlined = false;
                let result = html.replace(INJECTED_STYLESHEET, (_match, href: string) => {
                    const asset = isMapPage ? bundle?.[href.slice(1)] : undefined;
                    const css = asset?.type === 'asset' ? String(asset.source) : '';
                    if (css.includes(HEADER_CSS_MARKER)) {
                        headerCssInlined = true;
                        links.push(`<style>${css}</style>`);
                        return '';
                    }
                    links.push(`<link rel="stylesheet" crossorigin href="${href}" media="print" onload="this.media='all'">`);
                    // JavaScript 無効だと onload が動かず media=print のままになるので、通常読み込みの代替を添える
                    links.push(`<noscript><link rel="stylesheet" crossorigin href="${href}"></noscript>`);
                    return '';
                });
                if (isMapPage && bundle && !headerCssInlined) {
                    throw new Error('index.html に共通ヘッダーの CSS を入れられません（HEADER_CSS_MARKER を含む CSS が見つかりません）');
                }
                if (ENTRY_CSS_PLACEHOLDER.test(result)) {
                    result = result.replace(ENTRY_CSS_PLACEHOLDER, () => links.join('\n  '));
                } else if (links.length > 0) {
                    result = result.replace('</head>', `  ${links.join('\n  ')}\n</head>`);
                }
                return result;
            },
        },
    };
}

/** SEAROUTE_DEV_ROUTE_DATA_ORIGIN を指定すると、手元で配信している見本データを開発サーバーで見られる */
const ROUTE_DATA_ORIGIN = process.env.SEAROUTE_DEV_ROUTE_DATA_ORIGIN ?? 'https://pmtiles.searoute.info';
const ROUTE_DATA_PROXY_PATH = '/__route-data';

/**
 * 開発サーバー専用: 航路データ（pmtiles.searoute.info）を同じオリジンのプロキシ経由で取得する
 * 配信元は本番のオリジンにしか CORS を許可していないため、127.0.0.1:5173 から直接は読めない。
 * 相対パスなので Quick Tunnel 経由のアクセスでも同じプロキシを通る。
 * ビルド・プレビュー・Vitest では何もしない（本番の URL のまま。src/config/routeData.ts）。
 */
function devRouteDataProxy(): Plugin {
    return {
        name: 'searoute-dev-route-data-proxy',
        apply: (_config, { command }) => command === 'serve' && !process.env.VITEST,
        config: () => ({
            define: { __SEAROUTE_DEV_ROUTE_DATA_BASE__: JSON.stringify(ROUTE_DATA_PROXY_PATH) },
            server: {
                proxy: {
                    [ROUTE_DATA_PROXY_PATH]: {
                        target: ROUTE_DATA_ORIGIN,
                        changeOrigin: true,
                        rewrite: (path) => path.slice(ROUTE_DATA_PROXY_PATH.length),
                    },
                },
            },
        }),
    };
}

/**
 * ビルド: pages/ に置いた HTML を dist/pages/ ではなく dist 直下へ書き出す（URL は従来どおり /routeList など）
 * HTML 内のアセット・public のパスはルート相対（/assets/... /img/...）なので、置き場所を変えても壊れない
 */
function flattenPagesOutput(): Plugin {
    return {
        name: 'searoute-flatten-pages-output',
        apply: 'build',
        enforce: 'post',
        generateBundle(_options, bundle) {
            for (const [key, output] of Object.entries(bundle)) {
                if (output.type !== 'asset' || !output.fileName.startsWith(`${PAGES_DIR}/`)) continue;
                delete bundle[key];
                this.emitFile({ type: 'asset', fileName: output.fileName.slice(PAGES_DIR.length + 1), source: output.source });
            }
        },
    };
}

/** 開発サーバーで pages/ の HTML を返す URL（本番の URL → pages/ 内のファイル名）。プリレンダリングだけで中身を作るページは別扱い（下） */
const DEV_PAGE_PATHS: Record<string, string> = {
    '/': 'index.html',
    '/index.html': 'index.html',
    '/routeList': 'routeList.html',
    '/routeList.html': 'routeList.html',
    '/internationalRouteList': 'internationalRouteList.html',
    '/internationalRouteList.html': 'internationalRouteList.html',
    '/overseasRouteList': 'overseasRouteList.html',
    '/overseasRouteList.html': 'overseasRouteList.html',
};

const ROUTE_DETAIL_PATH = /^\/route\/([^/?#]+)(\/?)(?:\?.*)?$/;
/** /port/・/port/<placeId>/（末尾スラッシュなしはリダイレクト） */
const PORT_PAGE_PATH = /^\/port(?:\/([^/?#]+))?(\/?)(?:\?.*)?$/;
/** 開発サーバーで描画して返す、プリレンダリングだけで中身を作るページ（URL → 雛形の HTML ファイル名） */
const STATIC_PRERENDERED_PATHS: Record<string, string> = {
    '/privacy': 'privacy.html',
    '/privacy.html': 'privacy.html',
    '/about': 'about.html',
    '/about.html': 'about.html',
    '/guide': 'guide.html',
    '/guide.html': 'guide.html',
    '/data': 'data.html',
    '/data.html': 'data.html',
    '/terms': 'terms.html',
    '/terms.html': 'terms.html',
    '/contact': 'contact.html',
    '/contact.html': 'contact.html',
};

/**
 * 開発サーバー専用: 航路詳細ページ（/route/<routeId>/）・サイトの案内ページ（サイト情報など）を開いたときに、ビルド時と同じ HTML をその場で描画して返す
 * 本番では route/<routeId>/index.html をビルド時に書き出すため（prerenderPages）、開発サーバーには実体のファイルが無い。
 * 航路データ（routePages.json）は Node から配信元を直接読む（CORS はブラウザだけの制約）。一度読んだら開発サーバーを止めるまで使い回す。
 */
function devPrerenderedPages(): Plugin {
    let routePages: Promise<RoutePageRecord[]> | null = null;
    let portPagesData: Promise<unknown> | null = null;
    return {
        name: 'searoute-dev-prerendered-pages',
        apply: (_config, { command }) => command === 'serve' && !process.env.VITEST,
        configureServer(server) {
            // 地図・航路一覧は pages/ の HTML を Vite にそのまま変換させる（URL だけ pages/ 内へ読み替える）
            server.middlewares.use((req, _res, next) => {
                const [path, query] = (req.url ?? '').split('?');
                const fileName = DEV_PAGE_PATHS[path];
                if (fileName) req.url = `/${PAGES_DIR}/${fileName}${query === undefined ? '' : `?${query}`}`;
                next();
            });
            // 中身をビルド時のプリレンダリングだけで作るページ（クライアントでは描画しない）も、同じ HTML をその場で描画して返す
            server.middlewares.use(async (req, res, next) => {
                const fileName = STATIC_PRERENDERED_PATHS[(req.url ?? '').split('?')[0]];
                if (!fileName) return next();
                try {
                    const prerender = await server.ssrLoadModule('/src/entrypoints/prerender.tsx') as typeof Prerender;
                    const page = prerender.renderPages(BUILD_NUMBER)[fileName];
                    const template = await server.transformIndexHtml(`/${PAGES_DIR}/${fileName}`, await readFile(resolve(PAGES_ROOT, fileName), 'utf8'), req.originalUrl);
                    res.setHeader('Content-Type', 'text/html; charset=utf-8');
                    res.end(applyPrerenderedPage(template, page));
                } catch (error) {
                    next(error);
                }
            });
            // 海外の地域ごとの航路一覧。航路の表はブラウザで読み込む
            server.middlewares.use(async (req, res, next) => {
                const path = (req.url ?? '').split('?')[0].replace(/\.html$/, '');
                if (!path.startsWith('/overseasRouteList/')) return next();
                try {
                    const prerender = await server.ssrLoadModule('/src/entrypoints/prerender.tsx') as typeof Prerender;
                    const found = prerender.renderOverseasRegionPages().find((item) => item.path === path);
                    if (!found) return next();
                    const source = await readFile(resolve(PAGES_ROOT, OVERSEAS_REGION_TEMPLATE), 'utf8');
                    const template = await server.transformIndexHtml(`/${PAGES_DIR}/${OVERSEAS_REGION_TEMPLATE}`, source, req.originalUrl);
                    res.setHeader('Content-Type', 'text/html; charset=utf-8');
                    res.end(applyTemplatePage(template, found.page));
                } catch (error) {
                    next(error);
                }
            });
            server.middlewares.use(async (req, res, next) => {
                const match = ROUTE_DETAIL_PATH.exec(req.url ?? '');
                if (!match) return next();
                // 本番（Cloudflare）と同じく末尾スラッシュ付きの URL にそろえる
                if (!match[2]) {
                    res.statusCode = 301;
                    res.setHeader('Location', `/route/${match[1]}/`);
                    return res.end();
                }
                try {
                    const prerender = await server.ssrLoadModule('/src/entrypoints/prerender.tsx') as typeof Prerender;
                    // データはビルドと同じく SEAROUTE_ROUTE_PAGES_FILE があればそのファイル（毎回読み直す）、なければ配信元
                    const routePagesFile = process.env.SEAROUTE_ROUTE_PAGES_FILE;
                    if (routePagesFile) {
                        routePages = readFile(resolve(root, routePagesFile), 'utf8').then((text) => prerender.normalizeRoutePages(JSON.parse(text)));
                    }
                    routePages ??= fetch(`${ROUTE_DATA_ORIGIN}/lightweight/routePages.json?v=${Date.now()}`)
                        .then(async (response) => {
                            if (!response.ok) throw new Error(`routePages.json の取得に失敗しました: ${response.status}`);
                            return prerender.normalizeRoutePages(await response.json());
                        });
                    const records = await routePages.catch((error: unknown) => {
                        routePages = null;
                        throw error;
                    });
                    const routeId = decodeURIComponent(match[1]);
                    const record = records.find((item) => item.routeId === routeId);
                    if (!record) return next();
                    const page = prerender.renderRouteDetailPage(record, records);
                    const source = await readFile(resolve(PAGES_ROOT, ROUTE_DETAIL_TEMPLATE), 'utf8');
                    const template = await server.transformIndexHtml(`/${PAGES_DIR}/${ROUTE_DETAIL_TEMPLATE}`, source, req.originalUrl);
                    const html = applyPrerenderedPage(template, { app: page.app, bodyEnd: page.bodyEnd })
                        .replace(ROUTE_HEAD_PLACEHOLDER, () => page.head ?? '');
                    res.setHeader('Content-Type', 'text/html; charset=utf-8');
                    res.end(html);
                } catch (error) {
                    next(error);
                }
            });
            // 港一覧（/port/）・港ページ（/port/<placeId>/）。データは SEAROUTE_PORT_PAGES_FILE があればそのファイル、なければ配信元
            server.middlewares.use(async (req, res, next) => {
                const match = PORT_PAGE_PATH.exec(req.url ?? '');
                if (!match) return next();
                const placeId = match[1];
                if (!match[2]) {
                    res.statusCode = 301;
                    res.setHeader('Location', placeId ? `/port/${placeId}/` : '/port/');
                    return res.end();
                }
                try {
                    const prerender = await server.ssrLoadModule('/src/entrypoints/prerender.tsx') as typeof Prerender;
                    routePages ??= fetch(`${ROUTE_DATA_ORIGIN}/lightweight/routePages.json?v=${Date.now()}`)
                        .then(async (response) => {
                            if (!response.ok) throw new Error(`routePages.json の取得に失敗しました: ${response.status}`);
                            return prerender.normalizeRoutePages(await response.json());
                        });
                    const portPagesFile = process.env.SEAROUTE_PORT_PAGES_FILE;
                    portPagesData ??= portPagesFile
                        ? readFile(resolve(root, portPagesFile), 'utf8').then((text) => JSON.parse(text) as unknown)
                        : fetch(`${ROUTE_DATA_ORIGIN}/lightweight/portPages.json?v=${Date.now()}`).then(async (response) => {
                            if (!response.ok) throw new Error(`portPages.json の取得に失敗しました: ${response.status}`);
                            return response.json() as Promise<unknown>;
                        });
                    const [records, rawPortPages] = await Promise.all([routePages, portPagesData]).catch((error: unknown) => {
                        routePages = null;
                        portPagesData = null;
                        throw error;
                    });
                    const path = placeId ? `/port/${placeId}/` : '/port/';
                    const found = prerender.renderPortPages(prerender.normalizePortPages(rawPortPages), records).find((item) => item.path === path);
                    if (!found) return next();
                    const source = await readFile(resolve(PAGES_ROOT, PORT_TEMPLATE), 'utf8');
                    const template = await server.transformIndexHtml(`/${PAGES_DIR}/${PORT_TEMPLATE}`, source, req.originalUrl);
                    res.setHeader('Content-Type', 'text/html; charset=utf-8');
                    res.end(applyTemplatePage(template, found.page));
                } catch (error) {
                    next(error);
                }
            });
        },
    };
}

const ICON_CSS_PLACEHOLDER =/<!-- searoute:icon-css[\s\S]*?-->/;
const ICON_CSS_PATH = resolve(root, 'src/styles/icons.css');
const ICON_LICENSE = '/*! Font Awesome Free 7.3.1 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License) Copyright 2026 Fonticons, Inc. */';

/**
 * アイコン（インライン SVG）用の CSS を各 HTML の head へインライン展開する
 * 非同期読み込みの CSS より前に効かせ、SVG が未スタイルの大きさで一瞬描画されるのを防ぐ（旧 Font Awesome の CSS と同じ位置）
 */
function inlineIconStyles(): Plugin {
    return {
        name: 'searoute-inline-icon-css',
        async transformIndexHtml(html) {
            if (!ICON_CSS_PLACEHOLDER.test(html)) return html;
            const css = (await readFile(ICON_CSS_PATH, 'utf8'))
                .replace(/\/\*[\s\S]*?\*\//g, '')
                .replace(/\s*\n\s*/g, '')
                .trim();
            return html.replace(ICON_CSS_PLACEHOLDER, `<style>${ICON_LICENSE}${css}</style>`);
        },
    };
}

const COMMON_CSS_HREF = '/css/common.css';
const COMMON_CSS_PATH = resolve(root, 'public/css/common.css');

/**
 * public/css/common.css の読み込みに内容のハッシュ（?v=）を付ける
 * 同じ URL のままだとブラウザが古い CSS を最大 12 時間使い続け、新しい JS と混ざって画面が崩れるため
 */
function versionCommonStylesheet(): Plugin {
    return {
        name: 'searoute-version-common-css',
        apply: 'build',
        async transformIndexHtml(html) {
            if (!html.includes(`href="${COMMON_CSS_HREF}"`)) return html;
            const hash = createHash('sha256').update(await readFile(COMMON_CSS_PATH)).digest('hex').slice(0, 8);
            return html.replaceAll(`href="${COMMON_CSS_HREF}"`, `href="${COMMON_CSS_HREF}?v=${hash}"`);
        },
    };
}

const COOKIE_BANNER_HEAD_PLACEHOLDER = /<!-- searoute:cookie-banner-head[\s\S]*?-->/;
// 地図画面（index.html のインライン CSS・スクリプト）と同じ判定。同意済み・JavaScript 無効時はバナーを出さない
const COOKIE_BANNER_HEAD = [
    '<style>.site-cookie-banner{display:none}html[data-cookie-banner="show"] .site-cookie-banner{display:block}</style>',
    '<script>(function(){var hasConsent=document.cookie.split("; ").some(function(cookie){return cookie.split("=")[0]==="cookieConsent";});'
        + 'if(!hasConsent)document.documentElement.setAttribute("data-cookie-banner","show");})();</script>',
].join('\n  ');

/**
 * 地図以外のページ（航路一覧・航路詳細・プライバシーポリシー）の Cookie バナーの表示判定を head へ入れる
 * HTML 解析中に表示を決めるため、非同期読み込みの CSS には頼らずインラインで置く（src/presentation/common/StaticCookieBanner.tsx）
 */
function inlineCookieBannerHead(): Plugin {
    return {
        name: 'searoute-inline-cookie-banner-head',
        transformIndexHtml(html) {
            return html.replace(COOKIE_BANNER_HEAD_PLACEHOLDER, COOKIE_BANNER_HEAD);
        },
    };
}

export default defineConfig({
    plugins: [react(), tailwindcss(), inlineIconStyles(), versionCommonStylesheet(), inlineCookieBannerHead(), asyncStylesheets(), flattenPagesOutput(), prerenderPages(), devRouteDataProxy(), devPrerenderedPages()],
    // 公開ディレクトリ（data/ style/ img/ manifest.json 等）は同じURLのまま dist 直下へコピーされる
    publicDir: 'public',
    build: {
        outDir: 'dist',
        emptyOutDir: true,
        // maplibre チャンク（ライブラリ単体で約 1.1MB・分割不可）のみが閾値を超えるため上限を合わせる
        chunkSizeWarningLimit: 1200,
        rollupOptions: {
            output: {
                // MapLibre（約 800KB）を独立チャンクにしてエントリーの肥大化とキャッシュ無効化を避ける
                manualChunks(id) {
                    const normalizedId = id.replace(/\\/g, '/');
                    // CSS（エントリーで静的 import）をこのチャンクに入れるとエントリーが MapLibre を静的 import してしまう
                    if (/\.css($|\?)/.test(normalizedId)) {
                        return undefined;
                    }
                    if (normalizedId.includes('node_modules/maplibre-gl/') || normalizedId.includes('node_modules/@maplibre/')) {
                        return 'maplibre';
                    }
                    if (/node_modules\/(react|react-dom|scheduler)\//.test(normalizedId)) {
                        return 'react';
                    }
                    return undefined;
                },
            },
            input: {
                index: resolve(PAGES_ROOT, 'index.html'),
                routeList: resolve(PAGES_ROOT, 'routeList.html'),
                internationalRouteList: resolve(PAGES_ROOT, 'internationalRouteList.html'),
                overseasRouteList: resolve(PAGES_ROOT, 'overseasRouteList.html'),
                overseasRegion: resolve(PAGES_ROOT, OVERSEAS_REGION_TEMPLATE),
                privacy: resolve(PAGES_ROOT, 'privacy.html'),
                about: resolve(PAGES_ROOT, 'about.html'),
                guide: resolve(PAGES_ROOT, 'guide.html'),
                data: resolve(PAGES_ROOT, 'data.html'),
                terms: resolve(PAGES_ROOT, 'terms.html'),
                contact: resolve(PAGES_ROOT, 'contact.html'),
                // 航路詳細ページの雛形（プリレンダリングで route/<routeId>/index.html に展開し、dist からは消す）
                routeDetail: resolve(PAGES_ROOT, ROUTE_DETAIL_TEMPLATE),
                // 港一覧・港ページの雛形（同じく port/ 配下に展開して消す）
                port: resolve(PAGES_ROOT, PORT_TEMPLATE),
            },
        },
    },
    server: {
        host: '127.0.0.1',
        port: 5173,
        strictPort: true,
        // Cloudflare Quick Tunnel（*.trycloudflare.com）経由のアクセスを許可
        allowedHosts: ['.trycloudflare.com'],
        // お問い合わせの Worker（npm run dev:contact）
        proxy: { '/api/contact': 'http://127.0.0.1:8787' },
    },
    preview: {
        port: 4173,
        strictPort: true,
    },
});
