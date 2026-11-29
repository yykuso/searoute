/**
 * 地図の検索欄: 航路（lightweight JSON）と地名（ジオコーディング）をまとめて検索する
 */
import type { GeocoderFeature, GeocodingService, RouteListRepository } from '../ports';

export interface RouteSearchSource {
    sourceId: string;
    dataPath: string;
}

export interface RouteSearchHit {
    routeId: string;
    sourceId: string;
    routeName: string;
    businessName: string;
}

export interface RouteSearchTarget {
    routeId: string;
    sourceId: string;
}

interface IndexedRoute extends RouteSearchHit {
    searchKey: string;
}

/** 全角半角・大文字小文字・空白の違いを無視して比べるための正規化 */
export function normalizeSearchText(text: unknown): string {
    return String(text ?? '').normalize('NFKC').toLocaleLowerCase('ja').replace(/\s+/g, '');
}

/**
 * 航路名・事業者名・船名から航路を探す
 * データは最初の検索で読み込み、以降は使い回す（すべて読めなかったときは次の検索で読み直す）
 */
export function createRouteSearch({
    repository,
    sources,
    limit = 5,
}: {
    repository: RouteListRepository;
    sources: RouteSearchSource[];
    limit?: number;
}) {
    let loading: Promise<IndexedRoute[]> | null = null;

    async function loadIndex(): Promise<IndexedRoute[]> {
        const results = await Promise.allSettled(sources.map(async ({ sourceId, dataPath }) => {
            const rows = await repository.loadRouteRows(dataPath);
            return rows.map((row): IndexedRoute => ({
                routeId: row.routeId,
                sourceId,
                routeName: row.routeName ?? '',
                businessName: row.businessName ?? '',
                searchKey: normalizeSearchText([row.routeName, row.businessName, row.shipName].join('\n')),
            }));
        }));
        if (results.every((result) => result.status === 'rejected')) {
            throw new Error('航路データを読み込めませんでした');
        }
        return results.flatMap((result) => (result.status === 'fulfilled' ? result.value : []));
    }

    function getIndex(): Promise<IndexedRoute[]> {
        loading ??= loadIndex().catch((error: unknown) => {
            loading = null;
            throw error;
        });
        return loading;
    }

    async function search(query: string): Promise<RouteSearchHit[]> {
        const normalizedQuery = normalizeSearchText(query);
        if (!normalizedQuery) return [];

        let index: IndexedRoute[];
        try {
            index = await getIndex();
        } catch {
            return [];
        }

        return index
            .filter((route) => route.searchKey.includes(normalizedQuery))
            .slice(0, limit)
            .map(({ routeId, sourceId, routeName, businessName }) => ({ routeId, sourceId, routeName, businessName }));
    }

    return { search };
}

export type RouteSearch = ReturnType<typeof createRouteSearch>;

const ROUTE_PLACE_TYPE = 'route';

/**
 * 航路を検索欄の候補（GeocoderFeature）にする
 * 航路は位置を持たないため座標はダミー。選択時は getRouteSearchTarget で航路を判別して別処理にする
 */
function toRouteFeature(hit: RouteSearchHit): GeocoderFeature {
    const label = hit.businessName ? `${hit.routeName}（${hit.businessName}）` : hit.routeName;
    return {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [0, 0] },
        place_name: `航路: ${label}`,
        properties: { routeId: hit.routeId, sourceId: hit.sourceId, routeName: hit.routeName, businessName: hit.businessName },
        text: hit.routeName,
        place_type: [ROUTE_PLACE_TYPE],
        center: [0, 0],
    };
}

/** 検索欄で選ばれた候補が航路なら、その routeId と sourceId を返す */
export function getRouteSearchTarget(feature: Pick<GeocoderFeature, 'place_type' | 'properties'> | null | undefined): RouteSearchTarget | null {
    if (!feature?.place_type?.includes(ROUTE_PLACE_TYPE)) return null;
    const { routeId, sourceId } = feature.properties as { routeId?: unknown; sourceId?: unknown };
    if (typeof routeId !== 'string' || typeof sourceId !== 'string') return null;
    return { routeId, sourceId };
}

/** 航路の候補を先に、地名の候補を後に並べて返す */
export function createPlaceSearch({
    routeSearch,
    geocoding,
}: {
    routeSearch: Pick<RouteSearch, 'search'>;
    geocoding: Pick<GeocodingService, 'forwardGeocode'>;
}) {
    async function forwardGeocode(query: string): Promise<{ features: GeocoderFeature[] }> {
        const [routes, places] = await Promise.all([
            routeSearch.search(query),
            geocoding.forwardGeocode(query).catch(() => ({ features: [] as GeocoderFeature[] })),
        ]);
        return { features: [...routes.map(toRouteFeature), ...places.features] };
    }

    return { forwardGeocode };
}
