import { ROUTE_DATA_BASE_URL } from './routeData';

export interface ShareOverview {
    center: [number, number];
    zoom: number;
}

export interface RouteLayerConfig {
    pmtilesPath: string;
    /** 未設定時は PMTiles メタデータから解決して書き戻す */
    sourceLayer: string | null;
    datasetName: string;
    outlineColor: string;
    freqDefault: number;
    freqMultZ3: number;
    shareOverview: ShareOverview;
}

export type RouteLayerId =
    | 'geojson_sea_route'
    | 'geojson_international_sea_route'
    | 'geojson_overseas_sea_route'
    | 'geojson_limited_sea_route';

/** 航路・港・観光周遊船のタイル */
export const UNIFIED_PMTILES_PATH = `${ROUTE_DATA_BASE_URL}/searoute.pmtiles`;

const DEFAULT_SHARE_OVERVIEW: ShareOverview = { center: [137.5, 36.5], zoom: 4 };

export const ROUTE_LAYER_CONFIGS: Record<RouteLayerId, RouteLayerConfig> = {
    geojson_sea_route: {
        pmtilesPath: UNIFIED_PMTILES_PATH,
        sourceLayer: 'seaRoute',
        datasetName: 'seaRoute',
        outlineColor: '#FFFFFF',
        freqDefault: 3,
        freqMultZ3: 0.5,
        shareOverview: { center: [137.5, 36.5], zoom: 4 },
    },
    geojson_international_sea_route: {
        pmtilesPath: UNIFIED_PMTILES_PATH,
        sourceLayer: 'seaRoute_international',
        datasetName: 'internationalSeaRoute',
        outlineColor: '#FFFFFF',
        freqDefault: 1,
        freqMultZ3: 0.75,
        shareOverview: { center: [127, 33], zoom: 3 },
    },
    geojson_overseas_sea_route: {
        pmtilesPath: UNIFIED_PMTILES_PATH,
        sourceLayer: 'seaRoute_overseas',
        datasetName: 'seaRouteOverseas',
        outlineColor: '#FFFFFF',
        freqDefault: 1,
        freqMultZ3: 0.75,
        shareOverview: { center: [115, 15], zoom: 2 },
    },
    geojson_limited_sea_route: {
        pmtilesPath: UNIFIED_PMTILES_PATH,
        sourceLayer: 'seaRoute_limited',
        datasetName: 'limitedSeaRoute',
        outlineColor: '#000000',
        freqDefault: 1,
        freqMultZ3: 0.75,
        shareOverview: { center: [137.5, 36.5], zoom: 5 },
    },
};

/** 一覧用 JSON（lightweight）。航路一覧ページと地図の検索欄で使う（期間限定航路は含まない） */
export const ROUTE_LIST_DATA_SOURCES: Array<{ sourceId: RouteLayerId; dataPath: string }> = [
    { sourceId: 'geojson_sea_route', dataPath: `${ROUTE_DATA_BASE_URL}/lightweight/seaRoute.json` },
    { sourceId: 'geojson_international_sea_route', dataPath: `${ROUTE_DATA_BASE_URL}/lightweight/seaRoute_international.json` },
    { sourceId: 'geojson_overseas_sea_route', dataPath: `${ROUTE_DATA_BASE_URL}/lightweight/seaRoute_overseas.json` },
];

/** 任意の文字列キーで航路レイヤー設定を引く（未定義なら undefined） */
export function getRouteLayerConfig(sourceId: string | null | undefined): RouteLayerConfig | undefined {
    return (ROUTE_LAYER_CONFIGS as Record<string, RouteLayerConfig | undefined>)[sourceId as string];
}

export function getRouteShareOverview(sourceId: string): ShareOverview {
    return getRouteLayerConfig(sourceId)?.shareOverview ?? DEFAULT_SHARE_OVERVIEW;
}
