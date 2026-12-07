/**
 * MapLibre 地図インスタンスの生成と標準コントロールの組み込み
 * （旧 application/initializeMap.js の MapLibre 依存部分）
 */
import * as maplibregl from 'maplibre-gl';
import type { IControl, Map as MapLibreMap } from 'maplibre-gl';
import MaplibreGeocoder from '@maplibre/maplibre-gl-geocoder';
import { PMTiles, Protocol } from 'pmtiles';
// バンドル後は import.meta.url 基準のワーカー解決が効かないため、ワーカーを別途バンドルして URL を指定する
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import type { GeocoderFeature, GeocodingService, LngLat, MarkerPort, SettingsStore } from '../../application/ports';
import { getRouteSearchTarget } from '../../application/useCases/placeSearchUseCases';
import { bindGeocoderScrollGuard } from './geocoderScrollGuard';
import { renderGeocoderSuggestion } from './geocoderSuggestion';
import type { RouteSearchTarget } from '../../application/useCases/placeSearchUseCases';
import { bindGeolocateTrackingZoom, getInitialMapView, getMapRenderScale } from '../../application/useCases/mapUseCases';
import type { GeolocateControlLike, ZoomableMapLike } from '../../application/useCases/mapUseCases';
import { addResetClickEvent, isPortAtPoint } from './geoJsonLayerAdapter';
import { getCurrentMapStyleUrl, OSM_ATTRIBUTION } from './layerManager';
import { map, setMap } from './mapRegistry';
import {
    bindMapMoveEndPersistence,
    bindMapResizeGuards,
    scheduleMapResizeBurst,
    watchMapContainerResize,
} from './mapViewportGuard';
import { initPmtilesLayers, setRouteClickBlocker, setupPmtilesProtocol } from './pmtilesLayerAdapter';
import type { PmtilesEnvironment } from './pmtilesLayerAdapter';

export interface CreateSearouteMapOptions {
    container: string | HTMLElement;
    settings: SettingsStore;
    /** 航路・港湾以外をクリックしたとき */
    onBackgroundClick: () => void;
}

/**
 * 地図を生成し、ナビゲーション・現在地・縮尺コントロールと各種ガードを登録する
 * ハンバーガー等の UI コントロールは呼び出し側（presentation）が直後に addControl する
 */
export function createSearouteMap({ container, settings, onBackgroundClick }: CreateSearouteMapOptions): MapLibreMap {
    maplibregl.setWorkerUrl(maplibreWorkerUrl);
    setupPmtilesProtocol({
        windowRef: { pmtiles: { Protocol, PMTiles }, maplibregl } as unknown as PmtilesEnvironment,
    });
    initPmtilesLayers();

    const [mapCenter, mapZoom] = getInitialMapView(settings);

    setMap(new maplibregl.Map({
        container,
        style: getCurrentMapStyleUrl(),
        center: mapCenter,
        zoom: mapZoom,
        pitch: 0,
        pixelRatio: getMapRenderScale(),
        // OSM の帰属表示は1か所にまとめる（各ラスターの帰属表示には含めない）
        attributionControl: { customAttribution: OSM_ATTRIBUTION },
    }));

    map.addControl(new maplibregl.NavigationControl(), 'bottom-right');
    // showUserHeading は 6.1 の型定義に無いが、従来どおりの値を渡す
    const geolocateOptions = {
        trackUserLocation: true,
        positionOptions: { enableHighAccuracy: true },
        showUserHeading: true,
        fitBoundsOptions: { maxZoom: 15 },
    };
    const geolocateControl = new maplibregl.GeolocateControl(geolocateOptions);
    map.addControl(geolocateControl, 'bottom-right');
    bindGeolocateTrackingZoom({
        mapRef: map as unknown as ZoomableMapLike,
        geolocateControl: geolocateControl as unknown as GeolocateControlLike,
    });
    map.addControl(new maplibregl.ScaleControl(), 'bottom-left');

    bindMapMoveEndPersistence(settings);
    addResetClickEvent(onBackgroundClick);
    // 港と航路が重なるときは港のタップを優先する
    setRouteClickBlocker(isPortAtPoint);
    bindMapResizeGuards();

    map.on('load', () => {
        watchMapContainerResize();
        scheduleMapResizeBurst();
    });

    return map;
}

export interface GeocoderControlOptions {
    /** 航路の候補が選ばれたとき */
    onRouteSelected?: (target: RouteSearchTarget) => void;
}

const SEARCH_RESULT_ZOOM = 12;

/**
 * 検索バー（MapLibreGeocoder）を生成する
 * 候補を選んだときの移動とピンは自前で行う（航路の候補は位置を持たず、ライブラリに任せると (0, 0) へ移動するため）
 */
export function createGeocoderControl(
    geocoding: Pick<GeocodingService, 'forwardGeocode'>,
    { onRouteSelected }: GeocoderControlOptions = {},
): IControl {
    const geocoderApi = {
        forwardGeocode: async (config: { query?: string | number[] }) => geocoding.forwardGeocode(config.query as string),
    };

    const geocoder = new MaplibreGeocoder(geocoderApi as never, {
        maplibregl: maplibregl as never,
        flyTo: false,
        marker: false,
        placeholder: 'Search',
        collapsed: true,
        limit: 10,
        // Nominatim の利用規約でオートコンプリートは禁止。入力中は検索せず、Enter で検索する
        showResultsWhileTyping: false,
        // Enter での検索時に全候補へマーカーを立てて地図を動かさない（候補を選んだときだけ移動する）
        showResultMarkers: false,
        render: renderGeocoderSuggestion,
    } as never);

    let resultMarker: maplibregl.Marker | null = null;
    const clearResultMarker = () => {
        resultMarker?.remove();
        resultMarker = null;
    };

    geocoder.on('result', (event) => {
        // 候補は geocoderApi.forwardGeocode が返した GeocoderFeature
        const result = event.result as unknown as GeocoderFeature;
        clearResultMarker();
        const route = getRouteSearchTarget(result);
        if (route) {
            // 航路はドロワーで見せるので検索欄は空に戻す（ライブラリの選択処理が終わってから。キーボードも閉じる）
            setTimeout(() => {
                geocoder.clear();
                (document.activeElement as HTMLElement | null)?.blur();
            }, 0);
            onRouteSelected?.(route);
            return;
        }
        const center = result.center ?? result.geometry?.coordinates;
        if (!center) return;
        map.flyTo({ center, zoom: SEARCH_RESULT_ZOOM });
        resultMarker = new maplibregl.Marker({ color: 'red' }).setLngLat(center).addTo(map);
    });
    geocoder.on('clear', clearResultMarker);

    // geocoderにクラスを追加
    geocoder.onAdd = function(this: MaplibreGeocoder, mapRef: MapLibreMap) {
        const container = MaplibreGeocoder.prototype.onAdd.call(this, mapRef);
        container.classList.add('maplibregl-ctrl-group');
        // iOS Safari のキーボード表示中に、検索欄・候補リストの操作でページ全体が動かないようにする
        bindGeocoderScrollGuard(container);
        // 検索中はぐるぐると × が同じ位置に重なるので、× を隠す目印を付ける（CSS: .is-loading）
        const setLoading = (loading: boolean) => container.classList.toggle('is-loading', loading);
        this.on('loading', () => setLoading(true));
        this.on('results', () => setLoading(false));
        this.on('error', () => setLoading(false));
        keepSuggestionsOnBlur(this, container);
        return container;
    };

    return geocoder as unknown as IControl;
}

/** ライブラリ内部の候補リスト（suggestions）。公開 API がないため必要な部分だけ型を付ける */
interface GeocoderTypeahead {
    options: { hideOnBlur?: boolean };
    list: { hide(): void };
}

/**
 * 入力欄からフォーカスが外れても候補を残す（スマホでキーボードを閉じると候補まで消えて不親切なため）
 * かわりに、検索欄の外をタップ・クリックしたときに候補を隠す
 */
function keepSuggestionsOnBlur(geocoder: MaplibreGeocoder, container: HTMLElement): void {
    const typeahead = (geocoder as unknown as { _typeahead?: GeocoderTypeahead })._typeahead;
    if (!typeahead) return;
    typeahead.options.hideOnBlur = false;
    document.addEventListener('pointerdown', (event) => {
        if (!container.contains(event.target as Node)) typeahead.list.hide();
    });
}

/**
 * 初期表示後に遅延登録してジオコーダーの起動コストをずらす
 */
export function addGeocoderControlWhenIdle(
    geocoding: Pick<GeocodingService, 'forwardGeocode'>,
    options: GeocoderControlOptions = {},
): void {
    const add = () => map.addControl(createGeocoderControl(geocoding, options), 'top-left');
    if (typeof requestIdleCallback === 'function') {
        requestIdleCallback(add);
    } else {
        setTimeout(add, 100);
    }
}

/** 長押し・右クリック地点のピン（赤いマーカー） */
export function createMarkerAdapter(): MarkerPort {
    let longPressMarker: maplibregl.Marker | null = null;
    return {
        showPin(lngLat: LngLat) {
            longPressMarker?.remove();
            longPressMarker = new maplibregl.Marker({ color: 'red' })
                .setLngLat(lngLat)
                .addTo(map);
        },
        clearPin() {
            longPressMarker?.remove();
            longPressMarker = null;
        },
    };
}

/** 画面座標を地図座標へ変換する（長押し位置の取得用） */
export function unprojectPoint(x: number, y: number): { lat: number; lng: number } {
    return map.unproject([x, y]);
}
