/**
 * 航路一覧の各ページ（routeList.html・internationalRouteList.html・overseasRouteList.html・overseasRegion.html）のエントリーポイント
 * どのページかは URL で決める。React アプリ（routeListApp.tsx）はプリレンダリング済み HTML の初回描画後に読み込んでハイドレーションする
 */
import '../styles/tailwind.css';
import { overseasCountryPath, parseRouteListPage } from '../domain/routeListPath';
import { ROUTE_PAGE_LAYERS } from '../domain/routePage';
import { afterFirstPaint } from './afterFirstPaint';
import { bindSiteMenu } from '../presentation/common/siteMenuBinding';
import { bindAnchorScroll } from '../presentation/routeList/anchorScroll';
import { startStaticPageAnalytics } from './staticPageAnalytics';

/** 国際航路・韓国の表が /routeList にあったころのリンク */
const MOVED_ANCHORS: Record<string, string> = {
    '#international': ROUTE_PAGE_LAYERS.seaRoute_international.listPath,
    '#korea': overseasCountryPath('KR'),
};

const page = parseRouteListPage(location.pathname);
const movedTo = page.kind === 'domestic' ? MOVED_ANCHORS[location.hash] : undefined;
if (movedTo) location.replace(movedTo);
else bindAnchorScroll();

bindSiteMenu();
startStaticPageAnalytics();

afterFirstPaint(() => {
    void import('./routeListApp').then(({ startRouteListApp }) => startRouteListApp(document.getElementById('app') as HTMLElement, page));
});
