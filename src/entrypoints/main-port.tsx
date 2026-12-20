/**
 * 港一覧（/port/）・港ページ（/port/<placeId>/）のエントリーポイント（雛形は pages/port.html）
 * 本文はビルド時にプリレンダリング済み。CSS とアクセス解析を読み込み、
 * 港ページの埋め込み地図（MapLibre）は初回描画後に遅延読み込みする
 */
import '../styles/tailwind.css';
import { bindSiteMenu } from '../presentation/common/siteMenuBinding';
import { readPortMap } from '../presentation/port/portMap';
import { startEmbeddedMap } from './embeddedMap';
import { startStaticPageAnalytics } from './staticPageAnalytics';

bindSiteMenu();
startStaticPageAnalytics();

startEmbeddedMap('port-map', readPortMap);
