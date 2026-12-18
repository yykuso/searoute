/**
 * 地図ページの依存組み立て（Composition Root）
 * adapters の実装を application のポートへ注入し、presentation の MapPageServices として返す
 * 戻り値は React の Context（MapServicesProvider）経由で UI へ配布する
 * MapLibre 本体（adapters/map/mapFactory）は地図生成時に動的 import し、初回描画・ハイドレーションと評価を分ける
 */
import { createDrawerUseCases } from '../application/useCases/drawerUseCases';
import { createPlaceSearch, createRouteSearch } from '../application/useCases/placeSearchUseCases';
import { createOpenRouteWithLayer } from '../application/useCases/openRouteWithLayer';
import type { RouteSearchTarget } from '../application/useCases/placeSearchUseCases';
import { createRouteListRepository } from '../adapters/data/routeListRepository';
import { ROUTE_LIST_DATA_SOURCES } from '../config/routeLayers';
import { ensureSharedLayerEnabled, copyShareUrl } from '../application/useCases/shareUseCases';
import { restoreSharedRoute } from '../application/useCases/mapUseCases';
import {
    drawerViewModel,
    registerDrawerAction,
    registerDrawerCloseHandler,
} from '../application/viewModels/drawerViewModel';
import { createMapViewModel } from '../application/viewModels/mapViewModel';
import { createMapRouteFilterViewModel } from '../application/viewModels/routeFilterViewModel';
import { createLayersConfig } from '../config/layerConfig';
import { mapStyle } from '../config/mapStyles';
import { googleAnalytics } from '../adapters/analytics/googleAnalyticsAdapter';
import { createCookieConsent } from '../adapters/analytics/googleAnalyticsLoader';
import { browserClipboard, browserNavigation } from '../adapters/browser/browserAdapters';
import { configureLoadingIndicator } from '../adapters/data/dataLoader';
import { wikipediaImageSearch } from '../adapters/data/wikipediaImageAdapter';
import { nominatimGeocoding } from '../adapters/geocoding/nominatimGeocodingAdapter';
import { ContainerControl } from '../adapters/map/controlContainer';
import { focusSharedRoute, portRepository, setCruiseClickHandler, setPortClickHandler } from '../adapters/map/geoJsonLayerAdapter';
import { isIdInLayer, layerManager } from '../adapters/map/layerManager';
import { mapCamera } from '../adapters/map/mapCamera';
import {
    removeRouteHighlight,
    routeDetailsRepository,
    setRouteClickHandler,
    setRouteFilters,
    zoomToRoute,
    zoomToRouteSection,
} from '../adapters/map/pmtilesLayerAdapter';
import { getCookieSettingsRepository } from '../adapters/persistence/cookieControl';
import { createLoadingIndicator } from '../presentation/common/loadingIndicator';
import type { MarkerPort } from '../application/ports';
import type { MapHandle, MapPageServices } from '../presentation/map/mapPageServices';

type MapFactoryModule = typeof import('../adapters/map/mapFactory');

export function createMapServices({
    buildNumber,
}: { buildNumber: string }): MapPageServices {
    const settings = getCookieSettingsRepository();
    // ピン操作は地図生成後（MapLibre 読み込み後）にのみ呼ばれる
    let markerImpl: MarkerPort | null = null;
    const marker: MarkerPort = {
        showPin: (lngLat) => markerImpl?.showPin(lngLat),
        clearPin: () => markerImpl?.clearPin(),
    };
    const routeMap = {
        focusSharedRoute,
        zoomToRoute: (params: Parameters<typeof zoomToRoute>[0]) => zoomToRoute(params),
        zoomToRouteSection,
        removeRouteHighlight,
        setRouteFilters,
    };

    const loading = createLoadingIndicator();
    configureLoadingIndicator(loading);

    const drawer = createDrawerUseCases({
        routeDetails: routeDetailsRepository,
        imageSearch: wikipediaImageSearch,
        analytics: googleAnalytics,
        geocoding: nominatimGeocoding,
        routeMap,
        camera: mapCamera,
        marker,
        ports: portRepository,
        navigation: browserNavigation,
    });

    setRouteClickHandler(drawer.selectRoute);
    setPortClickHandler(drawer.selectPort);
    setCruiseClickHandler((event) => { void drawer.selectCruise(event); });

    registerDrawerAction('zoom-route', ({ routeId, sourceId }) => {
        void routeMap.zoomToRoute({ routeId, sourceId: sourceId as string });
    });
    registerDrawerAction('select-nearby-route', ({ routeId, sourceId }) => {
        if (routeId === undefined || sourceId === undefined) return;
        void drawer.selectNearbyRoute(routeId, sourceId);
    });
    registerDrawerAction('show-cruise', ({ cruiseId }) => {
        if (cruiseId !== undefined) drawer.showCruise(cruiseId);
    });
    registerDrawerAction('show-cruise-list', () => drawer.showCruiseList());
    registerDrawerAction('show-cruise-port', () => drawer.showCruisePort());
    registerDrawerAction('zoom-route-section', ({ routeId, lineId, sourceId }) => {
        void routeMap.zoomToRouteSection(routeId as string, lineId as string, sourceId as string);
    });
    registerDrawerCloseHandler(removeRouteHighlight);
    registerDrawerCloseHandler(() => marker.clearPin());

    const mapViewModel = createMapViewModel({
        getCookieImpl: (name) => settings.get(name),
        updateBaseMap: layerManager.updateBaseMap,
        addOverLayer: layerManager.addOverLayer,
        removeOverLayer: layerManager.removeOverLayer,
    });

    // 検索欄: 航路（lightweight JSON）と地名（Nominatim）
    const placeSearch = createPlaceSearch({
        routeSearch: createRouteSearch({ repository: createRouteListRepository(), sources: ROUTE_LIST_DATA_SOURCES }),
        geocoding: nominatimGeocoding,
    });

    return {
        drawerViewModel,
        mapViewModel,
        openCoordinate: (lat, lng) => drawer.openCoordinate(lat, lng),
        analytics: googleAnalytics,
        consent: createCookieConsent(),
        loading,
        buildNumber,
        async createMap(container, { onLayerEnabled }): Promise<MapHandle> {
            const { addGeocoderControlWhenIdle, createMarkerAdapter, createSearouteMap }: MapFactoryModule = await import('../adapters/map/mapFactory');
            markerImpl = createMarkerAdapter();
            const map = createSearouteMap({
                container,
                settings,
                onBackgroundClick: drawer.handleBackgroundClick,
            });

            // 検索欄の航路候補・港ドロワーの発着航路：レイヤーを有効にしてから共有URLと同じ手順で航路を開く
            const openRouteWithLayer = createOpenRouteWithLayer({
                isLayerActive: layerManager.isLayerActive,
                enableLayer: (sourceId) => mapViewModel.setLayerEnabled(sourceId, true),
                onLayerEnabled,
                openRoute: (routeId, sourceId) => drawer.openRoute(routeId, sourceId),
            });
            registerDrawerAction('open-route', ({ routeId, sourceId }) => {
                if (routeId && sourceId) void openRouteWithLayer(routeId, sourceId);
            });
            map.on('load', () => addGeocoderControlWhenIdle(placeSearch, {
                onRouteSelected: ({ routeId, sourceId }: RouteSearchTarget) => { void openRouteWithLayer(routeId, sourceId); },
            }));
            return {
                onceLoad: (callback) => { map.once('load', callback); },
                addControlContainer(id) {
                    const control = new ContainerControl(id);
                    map.addControl(control, 'top-right');
                    return control.container;
                },
                unproject: (x, y) => map.unproject([x, y]),
            };
        },
        getLayersConfig: (enabledLayers) => createLayersConfig(mapStyle, enabledLayers, isIdInLayer),
        createRouteFilterViewModel() {
            return createMapRouteFilterViewModel({ settings, applyToMap: setRouteFilters });
        },
        restoreShare(onLayerEnabled) {
            return restoreSharedRoute({
                ensureSharedLayerEnabled: () => ensureSharedLayerEnabled({
                    navigation: browserNavigation,
                    layers: layerManager,
                    onLayerEnabled,
                }),
                initShareFromUrl: drawer.restoreFromUrl,
            });
        },
        copyShareUrl(onCopied, onFallback) {
            return copyShareUrl({
                drawerViewModel,
                navigation: browserNavigation,
                clipboard: browserClipboard,
                onCopied,
                onFallback,
            });
        },
    };
}
