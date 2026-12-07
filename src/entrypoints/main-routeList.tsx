/**
 * 航路一覧ページ（routeList.html）のエントリーポイント
 * React アプリ（routeListApp.tsx）はプリレンダリング済み HTML の初回描画後に読み込んでハイドレーションする
 */
import '../styles/tailwind.css';
import { afterFirstPaint } from './afterFirstPaint';
import { bindSiteMenu } from '../presentation/common/siteMenuBinding';
import { startStaticPageAnalytics } from './staticPageAnalytics';

bindSiteMenu();
startStaticPageAnalytics();

afterFirstPaint(() => {
    void import('./routeListApp').then(({ startRouteListApp }) => startRouteListApp(document.getElementById('app') as HTMLElement));
});
