/**
 * 航路一覧の各ページの React アプリ（main-routeList.tsx から初回描画後に動的 import する）
 */
import { LISTED_REGIONS } from '../domain/routeListPath';
import type { RouteListPage } from '../domain/routeListPath';
import { OVERSEAS_REGIONS_SNAPSHOT_ID, ROUTE_LIST_SNAPSHOT_ID, parseOverseasRegionsSnapshot, parseRouteListSnapshot } from '../application/routeListSnapshot';
import { RouteListRoot } from '../presentation/routeList/RouteListRoot';
import { mountApp } from './mountApp';
import { createRouteListServices } from './routeListServices';

const embeddedText = (id: string) => document.getElementById(id)?.textContent;

export function startRouteListApp(container: HTMLElement, page: RouteListPage): void {
    const initialTables = parseRouteListSnapshot(embeddedText(ROUTE_LIST_SNAPSHOT_ID));
    const regions = parseOverseasRegionsSnapshot(embeddedText(OVERSEAS_REGIONS_SNAPSHOT_ID)) ?? LISTED_REGIONS;
    const { viewModel } = createRouteListServices(page, initialTables ?? undefined);
    mountApp(container, <RouteListRoot page={page} regions={regions} viewModel={viewModel} />);
    if (!initialTables) void viewModel.initialize();
}
