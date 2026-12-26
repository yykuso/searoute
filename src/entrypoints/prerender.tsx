/**
 * ビルド時プリレンダリング（SSG）
 * 各ページの React ツリーを HTML 文字列にし、ビルド成果物の <div id="app"> へ埋め込む（vite.config.ts の prerender プラグインから呼ぶ）
 * 地図・データ取得などブラウザ専用の処理は副作用（useEffect）でのみ動くため、ここではサービスを空実装で渡す
 */
import { renderToString } from 'react-dom/server';
import type { FetchLike } from '../adapters/http/fetchWithRetry';
import { createRouteListRepository } from '../adapters/data/routeListRepository';
import { assertRouteListHasDetailPages, buildLlmsFullText, buildRouteListJsonLd } from '../application/routeListPublication';
import { buildRouteDetailHead } from '../application/routeDetailPublication';
import { buildPortListHead, buildPortPageHead } from '../application/portPagePublication';
import { buildOverseasRegionHead } from '../application/overseasListPublication';
import { serializeOverseasRegionsSnapshot, serializeRouteListSnapshot } from '../application/routeListSnapshot';
import { buildSitemapXml } from '../application/sitemap';
import { loadRouteListTables } from '../application/useCases/loadRouteListTables';
import { ROUTE_DATA_BASE_URL } from '../config/routeData';
import { getRelatedRoutes, normalizeRoutePages } from '../domain/routePage';
import type { RoutePageRecord } from '../domain/routePage';
import { groupRowsByRegion } from '../domain/route';
import { LISTED_REGIONS, overseasRegionPath } from '../domain/routeListPath';
import type { ListedRegion, RouteListPage } from '../domain/routeListPath';
import { buildPortPagePath, buildPortPageView, getPortPagePlaces, groupFeaturedPlaces, normalizePortPages, regionLabel } from '../domain/portPage';
import type { PortPagesData, PortPlace } from '../domain/portPage';
import type { RouteTableState } from '../application/viewModels/routeListViewModel';
import { createDestinationViewModel } from '../application/viewModels/destinationViewModel';
import { createDrawerViewModel } from '../application/viewModels/drawerViewModel';
import { createMapViewModel } from '../application/viewModels/mapViewModel';
import { createRouteListViewModel } from '../application/viewModels/routeListViewModel';
import { createLoadingIndicator } from '../presentation/common/loadingIndicator';
import { MapPage } from '../presentation/map/MapPage';
import { MapServicesProvider } from '../presentation/map/mapPageServices';
import type { MapPageServices } from '../presentation/map/mapPageServices';
import { RouteDetailPage } from '../presentation/routeDetail/RouteDetailPage';
import { RouteListRoot } from '../presentation/routeList/RouteListRoot';
import { PortListPage, PortPage } from '../presentation/port/PortPages';
import { StaticCookieBanner } from '../presentation/common/StaticCookieBanner';
import { AboutPage } from '../presentation/infoPages/AboutPage';
import { ContactPage } from '../presentation/infoPages/ContactPage';
import { DataPage } from '../presentation/infoPages/DataPage';
import { GuidePage } from '../presentation/infoPages/GuidePage';
import { PrivacyPolicyPage } from '../presentation/infoPages/PrivacyPolicyPage';
import { TermsPage } from '../presentation/infoPages/TermsPage';
import { ROUTE_LIST_TABLE_CONFIGS, tablesForPage } from './routeListServices';

export { buildSitemapXml };

const FETCH_TIMEOUT_MS = 30_000;
export const SITE_URL = 'https://searoute.info';

function unavailable(): never {
    throw new Error('プリレンダリング中は利用できません');
}

/** プリレンダリング用のサービス（描画に必要な初期状態のみ提供） */
export function createStaticMapServices(): MapPageServices {
    return {
        createMap: unavailable,
        drawerViewModel: createDrawerViewModel(),
        drawerActions: {
            zoomToRoute: unavailable,
            zoomToRouteSection: unavailable,
            openRoute: unavailable,
            selectNearbyRoute: unavailable,
            showCruise: unavailable,
            showCruiseList: unavailable,
            showCruisePort: unavailable,
            selectAirport: unavailable,
            close: unavailable,
        },
        openCoordinate: unavailable,
        mapViewModel: createMapViewModel(),
        createRouteFilterViewModel: unavailable,
        destinationViewModel: createDestinationViewModel({
            repository: { loadCountries: async () => [] },
            camera: { fitBounds: unavailable },
            navigation: { getSearch: () => '', getPathname: () => '/', replaceState: () => {} },
            enableLayer: unavailable,
            closeDrawer: unavailable,
        }),
        restoreShare: async () => {},
        copyShareUrl: async () => {},
        analytics: { trackEvent: () => {} },
        consent: { hasConsent: () => false, accept: () => {} },
        loading: createLoadingIndicator(),
    };
}

export function renderMapPage(): string {
    return renderToString(
        <MapServicesProvider services={createStaticMapServices()}>
            <MapPage />
        </MapServicesProvider>,
    );
}

function renderRouteListApp(page: RouteListPage, regions: ListedRegion[], routeTables: RouteTableState[]): string {
    const viewModel = createRouteListViewModel({
        tables: [],
        repository: { loadRouteRows: async () => [] },
        initialTables: routeTables.length > 0 ? routeTables : undefined,
    });
    return renderToString(<RouteListRoot page={page} regions={regions} viewModel={viewModel} />);
}

export { assertRouteListHasDetailPages, buildLlmsFullText, normalizePortPages, normalizeRoutePages };

export type PrerenderedPage = { app: string; head?: string; bodyEnd?: string };

/** 地図以外のページの body 末尾に置く Cookie バナー（React ではハイドレーションしない） */
function renderStaticCookieBanner(): string {
    return renderToString(<StaticCookieBanner />);
}

/** 本文の後ろに Cookie バナーを足す（本文の bodyEnd があればその後ろ） */
function withCookieBanner(bodyEnd?: string): string {
    return [bodyEnd, renderStaticCookieBanner()].filter(Boolean).join('\n');
}

function renderRouteListPage(page: RouteListPage, allTables: RouteTableState[], regions: ListedRegion[] = LISTED_REGIONS): PrerenderedPage {
    const tables = tablesForPage(page, allTables);
    const app = renderRouteListApp(page, regions, tables);
    if (tables.length === 0) return { app, bodyEnd: withCookieBanner() };
    return {
        app,
        // 海外の国の一覧には航路の表が無いので、航路の一覧の構造化データも付けない
        head: page.kind === 'overseas' ? undefined : buildRouteListJsonLd(tables, SITE_URL),
        bodyEnd: withCookieBanner(serializeRouteListSnapshot(tables)),
    };
}

/**
 * 海外の地域ごとの航路一覧（overseasRouteList/<地域>.html）。載せている航路がある地域だけ作る
 * 航路データが無いとき（E2E・開発サーバー）は、ブラウザで読み込むので全地域を作る
 */
export function renderOverseasRegionPages(routeTables: RouteTableState[] = []): Array<{ fileName: string; path: string; page: PrerenderedPage }> {
    const rows = routeTables.filter(({ sourceId }) => sourceId === 'geojson_overseas_sea_route').flatMap((table) => table.rows);
    const groups = groupRowsByRegion(rows);
    const unlisted = groups.find(({ region }) => region === 'other');
    if (unlisted) {
        throw new Error(`一覧の地域が決まっていない国があります（src/domain/worldRegion.ts）: ${unlisted.countries.map(({ country }) => country).join(', ')}`);
    }
    const regions = groups.length > 0 ? LISTED_REGIONS.filter((region) => groups.some((group) => group.region === region)) : LISTED_REGIONS;
    return regions.map((region) => {
        const { app, head, bodyEnd } = renderRouteListPage({ kind: 'overseas-region', region }, routeTables, regions);
        const countryNames = groups.find((group) => group.region === region)?.countries.map(({ country }) => regionLabel(country)) ?? [];
        return {
            fileName: `${overseasRegionPath(region).slice(1)}.html`,
            path: overseasRegionPath(region),
            page: {
                app,
                head: [buildOverseasRegionHead(region, countryNames, SITE_URL), head].filter(Boolean).join('\n'),
                bodyEnd: groups.length > 0 ? [serializeOverseasRegionsSnapshot(regions), bodyEnd].join('\n') : bodyEnd,
            },
        };
    });
}

/** ページごとのプリレンダリング結果（キーはビルド成果物の HTML ファイル名） */
export function renderPages(buildNumber: string, routeTables: RouteTableState[] = []): Record<string, PrerenderedPage> {
    return {
        'index.html': { app: renderMapPage() },
        'routeList.html': renderRouteListPage({ kind: 'domestic' }, routeTables),
        'internationalRouteList.html': renderRouteListPage({ kind: 'international' }, routeTables),
        'overseasRouteList.html': renderRouteListPage({ kind: 'overseas' }, routeTables),
        'privacy.html': { app: renderToString(<PrivacyPolicyPage />), bodyEnd: withCookieBanner() },
        'about.html': { app: renderToString(<AboutPage />), bodyEnd: withCookieBanner() },
        'guide.html': { app: renderToString(<GuidePage />), bodyEnd: withCookieBanner() },
        'data.html': { app: renderToString(<DataPage buildNumber={buildNumber} />), bodyEnd: withCookieBanner() },
        'contact.html': { app: renderToString(<ContactPage />), bodyEnd: withCookieBanner() },
        'terms.html': { app: renderToString(<TermsPage />), bodyEnd: withCookieBanner() },
    };
}

/** ビルド時に航路一覧データを取得する（1件でも失敗したら reject） */
export function loadPrerenderRouteTables(): Promise<RouteTableState[]> {
    const stamp = Date.now();
    const fetchImpl: FetchLike = (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    const configs = ROUTE_LIST_TABLE_CONFIGS.map((config) => ({ ...config, dataPath: `${config.dataPath}?v=${stamp}` }));
    return loadRouteListTables(configs, createRouteListRepository({ fetchImpl }));
}

/** 航路詳細ページ（キーは route/<routeId>/index.html。同じ事業者の他航路を関連航路として渡す） */
export function renderRouteDetailPages(records: RoutePageRecord[], places: PortPlace[] = []): Array<{ fileName: string; page: PrerenderedPage }> {
    return records.map((record) => ({
        fileName: `route/${encodeURIComponent(record.routeId)}/index.html`,
        page: renderRouteDetailPage(record, records, places),
    }));
}

/** 航路詳細ページ 1 件（開発サーバーは開いたページだけをこれで描画する。vite.config.ts） */
export function renderRouteDetailPage(record: RoutePageRecord, records: RoutePageRecord[], places: PortPlace[] = []): PrerenderedPage {
    return {
        app: renderToString(<RouteDetailPage record={record} related={getRelatedRoutes(record, records)} portPlaces={getPortPagePlaces(record.routeId, places)} />),
        head: buildRouteDetailHead(record, SITE_URL),
        bodyEnd: withCookieBanner(),
    };
}

/** ビルド時に航路詳細ページのデータ（routePages.json）を取得する（失敗・routeId 重複は reject。取得元の切り替えは vite.config.ts） */
export async function loadPrerenderRoutePages(): Promise<RoutePageRecord[]> {
    const url = `${ROUTE_DATA_BASE_URL}/lightweight/routePages.json?v=${Date.now()}`;
    const response = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (!response.ok) {
        throw new Error(`routePages.json の取得に失敗しました: ${response.status} ${url}`);
    }
    return normalizeRoutePages(await response.json());
}

/**
 * 港一覧（port/index.html）と港ページ（port/<placeId>/index.html）。港一覧の雛形も港ページと同じ（pages/port.html）
 * 航路詳細ページのない航路は出さないので routePages を渡す
 */
export function renderPortPages(data: PortPagesData, routePages: RoutePageRecord[]): Array<{ fileName: string; path: string; page: PrerenderedPage }> {
    const pages = [{
        fileName: 'port/index.html',
        path: '/port/',
        page: {
            app: renderToString(<PortListPage groups={groupFeaturedPlaces(data.places)} />),
            head: buildPortListHead(SITE_URL),
            bodyEnd: withCookieBanner(),
        },
    }];
    for (const record of data.pages) {
        const view = buildPortPageView(record, data, routePages);
        if (!view) continue;
        pages.push({
            fileName: `port/${encodeURIComponent(record.placeId)}/index.html`,
            path: buildPortPagePath(record.placeId),
            page: {
                app: renderToString(<PortPage view={view} />),
                head: buildPortPageHead(view, SITE_URL),
                bodyEnd: withCookieBanner(),
            },
        });
    }
    return pages;
}

/** ビルド時に港ページのデータ（portPages.json）を取得する（失敗は reject。取得元の切り替えは vite.config.ts） */
export async function loadPrerenderPortPages(): Promise<PortPagesData> {
    const url = `${ROUTE_DATA_BASE_URL}/lightweight/portPages.json?v=${Date.now()}`;
    const response = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (!response.ok) {
        throw new Error(`portPages.json の取得に失敗しました: ${response.status} ${url}`);
    }
    return normalizePortPages(await response.json());
}
