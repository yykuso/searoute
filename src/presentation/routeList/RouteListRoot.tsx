/** 航路一覧の各ページの画面（ビルド時の描画とブラウザで共通） */
import type { ListedRegion, RouteListPage as RouteListPageRef } from '../../domain/routeListPath';
import { OverseasRegionPage, OverseasRouteListPage } from './OverseasRouteListPage';
import type { RouteListPageViewModel } from './RouteListFrame';
import { RouteListPage } from './RouteListPage';

export function RouteListRoot({ page, regions, viewModel }: {
    page: RouteListPageRef;
    /** 一覧ページのある海外の地域 */
    regions: ListedRegion[];
    viewModel: RouteListPageViewModel;
}) {
    if (page.kind === 'overseas') return <OverseasRouteListPage viewModel={viewModel} />;
    if (page.kind === 'overseas-region') return <OverseasRegionPage region={page.region} regions={regions} viewModel={viewModel} />;
    return <RouteListPage kind={page.kind} viewModel={viewModel} />;
}
