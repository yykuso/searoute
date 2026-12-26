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
import { createOverseasCountryRepository } from '../adapters/data/overseasCountryRepository';
import { createRouteListRepository } from '../adapters/data/routeListRepository';
import { ROUTE_LIST_DATA_SOURCES } from '../config/routeLayers';
import { ensureSharedLayerEnabled, copyShareUrl } from '../application/useCases/shareUseCases';
import { restoreSharedRoute } from '../application/useCases/mapUseCases';
import { createDrawerViewModel } from '../application/viewModels/drawerViewModel';
import { createMapViewModel } from '../application/viewModels/mapViewModel';
import { createDestinationViewModel } from '../application/viewModels/destinationViewModel';
import { createMapRouteFilterViewModel } from '../application/viewModels/routeFilterViewModel';
import { googleAnalytics } from '../adapters/analytics/googleAnalyticsAdapter';
import { createCookieConsent } from '../adapters/analytics/googleAnalyticsLoader';
import { browserClipboard, browserNavigation } from '../adapters/browser/browserAdapters';
import { configureLoadingIndicator } from '../adapters/data/dataLoader';
import { wikipediaImageSearch } from '../adapters/data/wikipediaImageAdapter';
import { nominatimGeocoding } from '../adapters/geocoding/nominatimGeocodingAdapter';
import { ContainerControl } from '../adapters/map/controlContainer';
import { createCruiseDetailsRepository } from '../adapters/data/cruiseDetailsRepository';
import { airRouteRepository } from '../adapters/data/airRouteRepository';
import { airRouteMap, AIRPORT_LAYER_ID } from '../adapters/map/airportLayerAdapter';
import { focusSharedRoute, portRepository, setAirportClickHandler, setCruiseClickHandler, setPortClickHandler } from '../adapters/map/geoJsonLayerAdapter';
import { layerManager } from '../adapters/map/layerManager';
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

export function createMapServices(): MapPageServices {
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

    const drawerViewModel = createDrawerViewModel();
    const drawer = createDrawerUseCases({
        drawerViewModel,
        routeDetails: routeDetailsRepository,
        imageSearch: wikipediaImageSearch,
        analytics: googleAnalytics,
        geocoding: nominatimGeocoding,
        routeMap,
        camera: mapCamera,
        marker,
        ports: portRepository,
        cruiseDetails: createCruiseDetailsRepository(),
        airRoutes: airRouteRepository,
        airRouteMap,
        navigation: browserNavigation,
    });

    setRouteClickHandler(drawer.selectRoute);
    setPortClickHandler(drawer.selectPort);
    setAirportClickHandler((airportId) => { void drawer.selectAirport(airportId); });
    setCruiseClickHandler((event) => { void drawer.selectCruise(event); });

    const mapViewModel = createMapViewModel({
        getCookieImpl: (name) => settings.get(name),
        setCookieImpl: (name, value, days) => settings.set(name, value, days),
        updateBaseMap: layerManager.updateBaseMap,
        addOverLayer: layerManager.addOverLayer,
        removeOverLayer: async (layerId) => {
            await layerManager.removeOverLayer(layerId);
            if (layerId === AIRPORT_LAYER_ID) drawer.closeAirport();
        },
        isLayerActive: layerManager.isLayerActive,
    });
    const enableLayer = (layerId: string) => mapViewModel.setLayerEnabled(layerId, true);
    const destinationViewModel = createDestinationViewModel({
        repository: createOverseasCountryRepository(),
        camera: mapCamera,
        navigation: browserNavigation,
        enableLayer: () => enableLayer('geojson_overseas_sea_route'),
        closeDrawer: drawer.close,
    });
    const openRouteWithLayer = createOpenRouteWithLayer({ enableLayer, openRoute: drawer.openRoute });

    // 検索欄: 航路（lightweight JSON）と地名（Nominatim）
    const placeSearch = createPlaceSearch({
        routeSearch: createRouteSearch({ repository: createRouteListRepository(), sources: ROUTE_LIST_DATA_SOURCES }),
        geocoding: nominatimGeocoding,
    });

    return {
        drawerViewModel,
        drawerActions: {
            zoomToRoute: (routeId, sourceId) => {
                drawerViewModel.revealMap();
                void routeMap.zoomToRoute({ routeId, sourceId });
            },
            zoomToRouteSection: (routeId, lineId, sourceId) => {
                drawerViewModel.revealMap();
                void routeMap.zoomToRouteSection(routeId, lineId, sourceId);
            },
            openRoute: (routeId, sourceId) => { void openRouteWithLayer(routeId, sourceId); },
            selectNearbyRoute: (routeId, sourceId) => { void drawer.selectNearbyRoute(routeId, sourceId); },
            showCruise: drawer.showCruise,
            showCruiseList: drawer.showCruiseList,
            showCruisePort: drawer.showCruisePort,
            selectAirport: (airportId) => { void drawer.selectDestinationAirport(airportId); },
            close: drawer.close,
        },
        mapViewModel,
        destinationViewModel,
        openCoordinate: (lat, lng) => drawer.openCoordinate(lat, lng),
        analytics: googleAnalytics,
        consent: createCookieConsent(),
        loading,
        async createMap(container): Promise<MapHandle> {
            const { addGeocoderControlWhenIdle, createMarkerAdapter, createSearouteMap }: MapFactoryModule = await import('../adapters/map/mapFactory');
            markerImpl = createMarkerAdapter();
            const map = createSearouteMap({
                container,
                settings,
                onBackgroundClick: drawer.close,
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
        createRouteFilterViewModel() {
            return createMapRouteFilterViewModel({ settings, applyToMap: setRouteFilters });
        },
        restoreShare() {
            return restoreSharedRoute({
                ensureSharedLayerEnabled: () => ensureSharedLayerEnabled({
                    navigation: browserNavigation,
                    enableLayer,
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
