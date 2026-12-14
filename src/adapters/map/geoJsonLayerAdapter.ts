/**
 * GeoJSONレイヤー管理モジュール
 *
 * 責務:
 * - 港湾データのGeoJSONレイヤーの追加・描画
 * - マーカー画像の読み込みと管理
 * - GeoJSONレイヤーのクリックイベント通知（ドロワー表示は application 側）
 * - 共有URLの航路へのカメラ移動・強調（RouteMapPort.focusSharedRoute）
 */
import type { FeatureCollection, Point } from 'geojson';
import type { MapGeoJSONFeature, MapLayerMouseEvent, MapMouseEvent } from 'maplibre-gl';
import type {
    CruiseClickEvent,
    PortClickEvent,
    PortRepository,
    SharedRouteTarget,
} from '../../application/ports';
import { ROUTE_DATA_BASE_URL } from '../../config/routeData';
import { getRouteLayerConfig, getRouteShareOverview } from '../../config/routeLayers';
import type { CruiseProperties, GeoJsonFeature, PortCollection, PortProperties, RouteProperties } from '../../domain/seaRoute';
import { loadData } from '../data/dataLoader';
import { map } from './mapRegistry';
import {
    addSeaRouteLayer,
    animateToRouteBounds,
    calculateBounds,
    calculateFitBoundsPadding,
    findRouteAtPoint,
    highlightRouteFeatures,
    loadRouteDetails,
    queryRouteFeatures,
    removeSeaRouteClickEvent,
} from './pmtilesLayerAdapter';
import { boundsFromBbox, type GeoBounds } from '../../domain/geoBounds';

export { setRouteFilters, toggleSuspendedRoutes } from './pmtilesLayerAdapter';

/** 港湾データ（searoute-pmtiles の乗り場マスターから生成して配信） */
const PORT_DATA_URL = `${ROUTE_DATA_BASE_URL}/lightweight/portData.geojson`;
/** 観光周遊船の点（試作。本番では PMTiles の seaRoute_cruise レイヤーから描く想定） */
const CRUISE_DATA_URL = `${ROUTE_DATA_BASE_URL}/geojson/seaRoute_cruise.geojson`;

type RouteFeature = GeoJsonFeature<RouteProperties>;

interface EventBinding {
    handleId: string;
    click: (event: MapLayerMouseEvent) => void;
    mousemove: () => void;
    mouseleave: () => void;
}

// EventHandle情報の保存（ポートレイヤー用）
const eventHandle: Record<string, EventBinding> = {};

// GeoJSONデータのキャッシュ（ポートレイヤー用）
const geoJsonDataCache: { geojson_port?: PortCollection } = {};

// 港湾クリック時の通知先（entrypoints で application のユースケースを登録する）
let portClickHandler: (event: PortClickEvent) => void = () => {};

export function setPortClickHandler(handler: ((event: PortClickEvent) => void) | null): void {
    portClickHandler = handler ?? (() => {});
}

// 観光周遊船クリック時の通知先
let cruiseClickHandler: (event: CruiseClickEvent) => void = () => {};

export function setCruiseClickHandler(handler: ((event: CruiseClickEvent) => void) | null): void {
    cruiseClickHandler = handler ?? (() => {});
}

/** 港湾データ（レイヤー追加時に読み込んだものを再利用） */
export const portRepository: PortRepository = {
    async getPorts() {
        if (!geoJsonDataCache.geojson_port) {
            geoJsonDataCache.geojson_port = await loadData<PortCollection>(PORT_DATA_URL);
        }
        return geoJsonDataCache.geojson_port;
    },
};

async function waitForMapSettled(): Promise<void> {
    await new Promise((resolve) => map.once('moveend', resolve));
    await new Promise((resolve) => map.once('idle', resolve));
}

function filterByRouteId(sourceId: string, normalizedRouteId: string | number): RouteFeature[] {
    return queryRouteFeatures(sourceId)?.features?.filter(
        (f) => f?.properties?.routeId == normalizedRouteId
    ) || [];
}

async function queryRouteFeaturesWithOverviewFallback(sourceId: string, normalizedRouteId: string | number): Promise<RouteFeature[]> {
    let matchingFeatures = filterByRouteId(sourceId, normalizedRouteId);

    if (matchingFeatures.length > 0) {
        return matchingFeatures;
    }

    const previousCenter = map.getCenter();
    const previousZoom = map.getZoom();
    const overview = getRouteShareOverview(sourceId);

    map.jumpTo({
        center: overview.center,
        zoom: overview.zoom,
    });
    await waitForMapSettled();

    matchingFeatures = filterByRouteId(sourceId, normalizedRouteId);

    if (matchingFeatures.length === 0) {
        map.jumpTo({
            center: [previousCenter.lng, previousCenter.lat],
            zoom: previousZoom,
        });
        await waitForMapSettled();
    }

    return matchingFeatures;
}

/**
 * 詳細JSONのbboxへ移動し、移動完了まで待つ。bboxがなければ何もせず false を返す
 */
async function flyToDetailsBounds(sourceId: string, routeId: string | number): Promise<boolean> {
    let bounds: GeoBounds | null = null;
    try {
        const details = await loadRouteDetails(routeId, sourceId);
        bounds = boundsFromBbox(details?.bbox);
    } catch (error) {
        console.warn(`Failed to load route bounds for ${routeId}`, error);
    }
    if (!bounds) return false;

    const moved = animateToRouteBounds(
        map as unknown as Parameters<typeof animateToRouteBounds>[0],
        bounds,
        calculateFitBoundsPadding({ reserveDrawerSpace: true }),
    );
    if (!moved) return false;

    await waitForMapSettled();
    return true;
}

/**
 * 共有URLの航路へ移動・強調し、該当フィーチャーを返す
 * 座標付きならその位置へ。座標なしなら詳細JSONのbboxへ直接移動し、
 * bboxがない・航路が見つからない場合は概観位置から探索して航路全体へ移動する
 */
export async function focusSharedRoute({ routeId, sourceId, lat, lng, zoom }: SharedRouteTarget): Promise<RouteFeature[]> {
    const hasPosition = !isNaN(lat as number) && !isNaN(lng as number);

    if (hasPosition) {
        map.flyTo({
            center: [lng as number, lat as number],
            zoom: !isNaN(zoom as number) ? zoom : Math.max(map.getZoom(), 8),
            duration: 1000,
        });

        await waitForMapSettled();
    }

    // 座標なし: 詳細JSONのbboxがあれば概観へジャンプせず直接航路範囲へ移動する
    let movedToDetailsBounds = false;
    if (!hasPosition) {
        movedToDetailsBounds = await flyToDetailsBounds(sourceId, routeId);
    }

    let matchingFeatures = hasPosition || movedToDetailsBounds
        ? filterByRouteId(sourceId, routeId)
        : [];
    if (!hasPosition && matchingFeatures.length === 0) {
        movedToDetailsBounds = false;
        matchingFeatures = await queryRouteFeaturesWithOverviewFallback(sourceId, routeId);
    }

    if (!matchingFeatures[0]) return [];

    if (!hasPosition && !movedToDetailsBounds) {
        const bounds = calculateBounds(matchingFeatures as Parameters<typeof calculateBounds>[0]);
        if (bounds) {
            animateToRouteBounds(
                map as unknown as Parameters<typeof animateToRouteBounds>[0],
                bounds,
                calculateFitBoundsPadding({ reserveDrawerSpace: true }),
            );
        }
    }

    highlightRouteFeatures(matchingFeatures);
    return matchingFeatures;
}

/**
 * GeoJsonLayerを追加する関数
 */
export async function addGeoJsonLayer(id: string): Promise<boolean> {
    if (id === 'geojson_port') {
        await addGeoJsonPortLayer();
        addPortClickEvent('geojson_port');
        return true;
    } else if (id === 'geojson_cruise') {
        await addCruiseLayer();
        addPointClickEvent('geojson_cruise', (feature, coordinates) => {
            cruiseClickHandler({ properties: feature.properties as CruiseProperties, coordinates });
        });
        return true;
    } else if (getRouteLayerConfig(id)) {
        return addSeaRouteLayer(id);
    } else {
        console.log('[Error] Layer not found : addGeoJsonLayer( ' + id + ' )');
        return false;
    }
}

/**
 * GeoJsonLayer用のMarkerを追加する関数
 */
export async function addMarker(id: string, url: string): Promise<void> {
    if (!map.hasImage(id)) {
        const anchorImage = await map.loadImage(url);
        map.addImage(id, anchorImage.data);
    }
}

function addCircleMarker(id: string, {
    size = 24,
    fillColor = '#ffffff',
    strokeColor = '#111111',
    strokeWidth = 3,
} = {}): void {
    if (map.hasImage(id)) return;

    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;

    const context = canvas.getContext('2d');
    if (!context) return;

    const radius = (size - strokeWidth) / 2;
    const center = size / 2;

    context.beginPath();
    context.arc(center, center, radius, 0, Math.PI * 2);
    context.fillStyle = fillColor;
    context.fill();
    context.lineWidth = strokeWidth;
    context.strokeStyle = strokeColor;
    context.stroke();

    const imageData = context.getImageData(0, 0, size, size);
    map.addImage(id, imageData);
}

async function addGeoJsonPortLayer(): Promise<void> {
    await addMarker('anchor_marker', './img/anchor.png');
    addCircleMarker('port_dot_marker');

    const portGeojson = await loadData<PortCollection>(PORT_DATA_URL);
    geoJsonDataCache.geojson_port = portGeojson;

    map.addSource('geojson_port', {
        type: 'geojson',
        data: portGeojson as unknown as FeatureCollection,
    });
    map.addLayer({
        id: 'geojson_port',
        type: 'symbol',
        source: 'geojson_port',
        layout: {
            'icon-image': [
                'step', ['zoom'],
                'port_dot_marker',
                9, 'anchor_marker',
            ],
            'icon-size': [
                'interpolate', ['linear'], ['zoom'],
                4, 0.3,
                8, 0.5,
                9, 0.3,
                12, 0.38,
                16, 0.5,
            ],
            'text-field': [
                'step', ['zoom'],
                '',
                8, ['coalesce', ['get', 'Name'], ['get', 'portName'], ''],
            ],
            'text-font': ['Noto Sans Regular'],
            'text-size': [
                'interpolate', ['linear'], ['zoom'],
                8, 10,
                14, 13,
            ],
            'text-offset': [0, 0],
            'text-radial-offset': [
                'interpolate', ['linear'], ['zoom'],
                8, 1.1,
                12, 1.3,
                16, 1.6,
            ],
            'text-anchor': 'top',
        },
        paint: {
            'text-color': '#111111',
            'text-halo-color': 'rgba(255,255,255,0.8)',
            'text-halo-width': 2,
            'text-halo-blur': 0,
        },
    });
}

/**
 * 観光周遊船の点（乗り場ごと）。ズーム 7 から表示し、名前はズーム 9 以降。重なりは symbol の自動間引きに任せる
 */
async function addCruiseLayer(): Promise<void> {
    addCircleMarker('cruise_marker', { size: 26, fillColor: '#0d9488', strokeColor: '#ffffff', strokeWidth: 4 });
    const cruiseGeojson = await loadData<FeatureCollection>(CRUISE_DATA_URL);
    if (map.getSource('geojson_cruise')) return;
    map.addSource('geojson_cruise', { type: 'geojson', data: cruiseGeojson });
    map.addLayer({
        id: 'geojson_cruise',
        type: 'symbol',
        source: 'geojson_cruise',
        minzoom: 7,
        layout: {
            'icon-image': 'cruise_marker',
            'icon-size': ['interpolate', ['linear'], ['zoom'], 7, 0.45, 12, 0.6, 16, 0.75],
            'text-field': ['step', ['zoom'], '', 9, ['get', 'cruiseName']],
            'text-font': ['Noto Sans Regular'],
            'text-size': ['interpolate', ['linear'], ['zoom'], 9, 10, 14, 12],
            'text-radial-offset': 1.0,
            'text-variable-anchor': ['top', 'bottom', 'right', 'left'],
            'text-optional': true,
        },
        paint: {
            'text-color': '#0f766e',
            'text-halo-color': 'rgba(255,255,255,0.9)',
            'text-halo-width': 2,
        },
    });
}

/**
 * Portに関するイベントを追加
 */
function addPortClickEvent(id: string, handleId: string = id): void {
    addPointClickEvent(id, (feature, coordinates) => {
        portClickHandler({ properties: feature.properties as PortProperties, coordinates });
    }, handleId);
}

/**
 * 点のレイヤー（港・観光周遊船）のクリック等を登録する。航路より優先して当たり判定する（isPortAtPoint）
 */
function addPointClickEvent(
    id: string,
    onFeatureClick: (feature: MapGeoJSONFeature, coordinates: [number, number]) => void,
    handleId: string = id,
): void {
    removeClickEvent(id);

    const onClick = (event: MapLayerMouseEvent) => {
        const feature = (event.features as MapGeoJSONFeature[])[0];
        const coordinates = (feature.geometry as Point).coordinates;
        onFeatureClick(feature, [coordinates[0], coordinates[1]]);
    };
    const onMouseMove = () => { map.getCanvas().style.cursor = 'pointer'; };
    const onMouseLeave = () => { map.getCanvas().style.cursor = ''; };

    map.on('click', handleId, onClick);
    map.on('mousemove', handleId, onMouseMove);
    map.on('mouseleave', handleId, onMouseLeave);

    eventHandle[id] = { handleId, click: onClick, mousemove: onMouseMove, mouseleave: onMouseLeave };
}

/**
 * クリックしたときのイベントを削除
 */
export function removeClickEvent(id: string): void {
    const binding = eventHandle[id];
    if (binding) {
        const handleId = binding.handleId;
        if (binding.click)     map.off('click',     handleId, binding.click);
        if (binding.mousemove) map.off('mousemove',  handleId, binding.mousemove);
        if (binding.mouseleave) map.off('mouseleave', handleId, binding.mouseleave);
        delete eventHandle[id];
        return;
    }

    // ポートに該当しない場合は航路イベントとして委譲
    removeSeaRouteClickEvent(id);
}

/**
 * なにもないところをクリックしたときに通知する（ドロワーを閉じる等は呼び出し側）
 */
export function addResetClickEvent(onBackgroundClick: () => void): void {
    map.on('click', (event: MapMouseEvent) => {
        if (isPortAtPoint(event.point)) return;
        // 航路は周囲の当たり判定込みで判定する（航路クリックと同じ基準にそろえる）
        if (findRouteAtPoint(event.point, event.originalEvent)) return;
        onBackgroundClick();
    });
}

/**
 * 指定した画面座標に港があるか（航路より港のタップを優先するために使う）
 */
export function isPortAtPoint(point: { x: number; y: number }): boolean {
    const layers = Object.values(eventHandle)
        .map(b => b.handleId)
        .filter(layerId => layerId && map.getLayer(layerId));
    if (layers.length === 0) return false;
    return map.queryRenderedFeatures([point.x, point.y], { layers }).length > 0;
}
