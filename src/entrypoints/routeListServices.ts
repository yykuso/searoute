/**
 * 航路一覧ページの依存組み立て（Composition Root）
 */
import type { RouteTableState } from '../application/viewModels/routeListViewModel';
import { createRouteListViewModel } from '../application/viewModels/routeListViewModel';
import type { RouteTableConfig } from '../application/viewModels/routeListViewModel';
import { createRouteListRepository } from '../adapters/data/routeListRepository';
import { ROUTE_LIST_DATA_SOURCES } from '../config/routeLayers';

const TABLE_SELECTORS: Record<string, string> = {
    geojson_sea_route: '.sea-route-table tbody',
    geojson_international_sea_route: '.international-sea-route-table tbody',
    geojson_overseas_sea_route: '.overseas-sea-route-table tbody',
};

// テーブル設定
export const ROUTE_LIST_TABLE_CONFIGS: RouteTableConfig[] = ROUTE_LIST_DATA_SOURCES.map(({ sourceId, dataPath }) => ({
    dataPath,
    selector: TABLE_SELECTORS[sourceId],
    sourceId,
}));

export function createRouteListServices({ initialTables }: { initialTables?: RouteTableState[] } = {}) {
    const viewModel = createRouteListViewModel({
        tables: ROUTE_LIST_TABLE_CONFIGS,
        repository: createRouteListRepository(),
        initialTables,
    });
    return { viewModel };
}

export type RouteListServices = ReturnType<typeof createRouteListServices>;
