/**
 * 航路一覧の各ページの依存組み立て（Composition Root）
 */
import type { RouteTableState } from '../application/viewModels/routeListViewModel';
import { createRouteListViewModel } from '../application/viewModels/routeListViewModel';
import type { RouteTableConfig } from '../application/viewModels/routeListViewModel';
import { createRouteListRepository } from '../adapters/data/routeListRepository';
import { ROUTE_LIST_DATA_SOURCES } from '../config/routeLayers';
import { getVisibleRouteColumns } from '../domain/route';
import type { RouteRow } from '../domain/route';
import type { RouteListPage } from '../domain/routeListPath';
import { worldRegionOf } from '../domain/worldRegion';

const TABLE_SELECTORS: Record<string, string> = {
    geojson_sea_route: '.sea-route-table tbody',
    geojson_international_sea_route: '.international-sea-route-table tbody',
    geojson_overseas_sea_route: '.overseas-sea-route-table tbody',
};

const PAGE_SOURCE_IDS: Record<RouteListPage['kind'], string> = {
    domestic: 'geojson_sea_route',
    international: 'geojson_international_sea_route',
    overseas: 'geojson_overseas_sea_route',
    'overseas-region': 'geojson_overseas_sea_route',
};

// テーブル設定
export const ROUTE_LIST_TABLE_CONFIGS: RouteTableConfig[] = ROUTE_LIST_DATA_SOURCES.map(({ sourceId, dataPath }) => ({
    dataPath,
    selector: TABLE_SELECTORS[sourceId],
    sourceId,
}));

/** そのページに要る行だけにする。海外の国の一覧は国ごとの件数しか出さないので、航路 ID だけを残す */
function pickRows(page: RouteListPage, rows: RouteRow[]): RouteRow[] {
    if (page.kind === 'overseas') return rows.map(({ routeId }) => ({ routeId }));
    if (page.kind === 'overseas-region') return rows.filter(({ routeId }) => worldRegionOf(routeId.slice(0, 2)) === page.region);
    return rows;
}

/** 全種類の表から、そのページに出すものを取り出す（ビルド時の描画用） */
export function tablesForPage(page: RouteListPage, tables: RouteTableState[]): RouteTableState[] {
    return tables.filter(({ sourceId }) => sourceId === PAGE_SOURCE_IDS[page.kind]).map((table) => {
        const rows = pickRows(page, table.rows);
        return { ...table, rows, visibleColumns: getVisibleRouteColumns(rows) };
    });
}

export function createRouteListServices(page: RouteListPage, initialTables?: RouteTableState[]) {
    const repository = createRouteListRepository();
    const viewModel = createRouteListViewModel({
        tables: ROUTE_LIST_TABLE_CONFIGS.filter(({ sourceId }) => sourceId === PAGE_SOURCE_IDS[page.kind]),
        repository: { loadRouteRows: async (dataPath) => pickRows(page, await repository.loadRouteRows(dataPath)) },
        initialTables,
    });
    return { viewModel };
}

export type RouteListServices = ReturnType<typeof createRouteListServices>;
