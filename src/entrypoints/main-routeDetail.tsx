/**
 * 航路詳細ページ（/route/<routeId>/。雛形は routeDetail.html）のエントリーポイント
 * 本文はビルド時にプリレンダリング済み。CSS とアクセス解析を読み込み、
 * 埋め込み地図（MapLibre）は初回描画後に遅延読み込みする
 */
import '../styles/tailwind.css';
import { bindSiteMenu } from '../presentation/common/siteMenuBinding';
import { readRouteDetailMap } from '../presentation/routeDetail/routeDetailMap';
import { startEmbeddedMap } from './embeddedMap';
import { startStaticPageAnalytics } from './staticPageAnalytics';

bindSiteMenu();
startStaticPageAnalytics();

startEmbeddedMap('route-detail-map', readRouteDetailMap);
