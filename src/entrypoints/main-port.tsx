/**
 * 港一覧（/port/）・港ページ（/port/<placeId>/）のエントリーポイント（雛形は pages/port.html）
 * 本文はビルド時にプリレンダリング済み。CSS とアクセス解析を読み込み、
 * 港ページの埋め込み地図（MapLibre）は初回描画後に遅延読み込みする
 */
import '../styles/tailwind.css';
import { afterFirstPaint } from './afterFirstPaint';
import { bindSiteMenu } from '../presentation/common/siteMenuBinding';
import { startStaticPageAnalytics } from './staticPageAnalytics';

bindSiteMenu();
startStaticPageAnalytics();

afterFirstPaint(() => {
    const element = document.getElementById('port-map');
    if (!element) return;
    void import('../presentation/port/portMap')
        .then(({ mountPortMap }) => mountPortMap(element))
        .catch((error: unknown) => {
            element.hidden = true;
            console.warn('港ページの地図を読み込めませんでした', error);
        });
});
