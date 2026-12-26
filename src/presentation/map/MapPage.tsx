/**
 * 地図ページ（index.html）のルートコンポーネント
 *
 * 初期化順序（旧 initializeMap / mapPage と同じ）:
 * 1. 詳細ドロワー・コンテキストメニュー・長押しを地図の load より前に登録（iOS の初回タップ対策）
 * 2. 地図生成（MapLibre は遅延読み込み）
 * 3. load 後に #detail-drawer とレイヤー・航路フィルターのコントロールを出し、保存された絞り込みとレイヤーを地図へ反映
 * 4. 共有URLの対象レイヤーを有効化してドロワーを復元
 *
 * ナビゲーション（マップ・航路一覧・サイト情報）は他のページと同じ共通ヘッダー（SiteHeader）。サイト情報は /about ページ
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { RouteFilterViewModel } from '../../application/viewModels/routeFilterViewModel';
import { CookieBanner } from '../common/CookieBanner';
import { LoadingIndicator } from '../common/loadingIndicator';
import { SiteHeader } from '../common/SiteHeader';
import { ToastHost } from '../common/toast';
import { ContextMenu } from './ContextMenu';
import type { ContextMenuRequest } from './ContextMenu';
import { DestinationControl } from './DestinationControl';
import { DetailDrawer } from './DetailDrawer';
import { LayerControl } from './LayerControl';
import { useMapServices } from './mapPageServices';
import type { MapHandle } from './mapPageServices';
import { bindMapPointerInteractions } from './mapPointerInteractions';

interface LoadedControls {
    routeContainer: HTMLElement;
    baseContainer: HTMLElement;
    destinationContainer: HTMLElement;
    routeFilterViewModel: RouteFilterViewModel;
}

export function MapPage() {
    const services = useMapServices();
    const mapRef = useRef<HTMLDivElement | null>(null);
    const [loadedControls, setLoadedControls] = useState<LoadedControls | null>(null);
    const [contextMenu, setContextMenu] = useState<ContextMenuRequest | null>(null);
    const closeContextMenu = useCallback(() => setContextMenu(null), []);

    useEffect(() => {
        const mapElement = mapRef.current;
        if (!mapElement) return undefined;

        let disposed = false;
        let unbindPointer: (() => void) | undefined;

        const initializeMap = (map: MapHandle) => {
            // load より前に登録しないと iOS Safari で初回タップが拾えない
            unbindPointer = bindMapPointerInteractions(mapElement, {
                onContextMenu: (viewport, mapPoint) => {
                    const point = map.unproject(mapPoint.x, mapPoint.y);
                    setContextMenu({ x: viewport.x, y: viewport.y, lat: point.lat, lng: point.lng });
                },
                onLongPress: (mapPoint) => {
                    const point = map.unproject(mapPoint.x, mapPoint.y);
                    services.openCoordinate(point.lat, point.lng);
                },
            });

            map.onceLoad(() => {
                const routeFilterViewModel = services.createRouteFilterViewModel();
                setLoadedControls({
                    // 上から順に並ぶ。よく使う「航路」を上に置く
                    routeContainer: map.addControlContainer('route-filter-control'),
                    baseContainer: map.addControlContainer('layers-control'),
                    destinationContainer: map.addControlContainer('destination-control'),
                    routeFilterViewModel,
                });
                routeFilterViewModel.initialize();
                void services.mapViewModel.showInitialLayers();
                void services.restoreShare();
                void services.destinationViewModel.restoreFromUrl();
            });

            services.mapViewModel.initialize();
        };

        services.createMap(mapElement).then((map) => {
            if (!disposed) initializeMap(map);
        }, (error: unknown) => {
            // MapLibre 6.7 以降は WebGL2 が使えないと生成時に例外を投げる（旧版は error イベント）。他の UI は動かし続ける
            console.error('Map initialization failed:', error);
        });

        return () => {
            disposed = true;
            unbindPointer?.();
        };
    }, [services]);

    return (
        <>
            <LoadingIndicator store={services.loading} />
            <SiteHeader rootHref="./" current="map" variant="map" />
            <div id="map" ref={mapRef}></div>
            <div className="safe-bottom-blocker"></div>

            <DetailDrawer viewModel={services.drawerViewModel} actions={services.drawerActions} ready={loadedControls !== null} copyShareUrl={services.copyShareUrl} />

            <ContextMenu request={contextMenu} onClose={closeContextMenu} />

            <CookieBanner consent={services.consent} />

            {loadedControls ? (
                <>
                    <LayerControl
                        routeContainer={loadedControls.routeContainer}
                        baseContainer={loadedControls.baseContainer}
                        mapViewModel={services.mapViewModel}
                        analytics={services.analytics}
                        routeFilterViewModel={loadedControls.routeFilterViewModel}
                    />
                    <DestinationControl container={loadedControls.destinationContainer} viewModel={services.destinationViewModel} />
                </>
            ) : null}
            <ToastHost />
        </>
    );
}
