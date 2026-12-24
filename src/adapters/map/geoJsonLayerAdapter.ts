/**
 * GeoJSONレイヤー管理モジュール
 *
 * 責務:
 * - 港・観光周遊船の点（PMTiles）のレイヤーの追加・描画
 * - マーカー画像の読み込みと管理
 * - 点のクリックイベント通知（ドロワー表示は application 側）
 * - 共有URLの航路へのカメラ移動・強調（RouteMapPort.focusSharedRoute）
 */
import type { Point } from 'geojson';
import type { ExpressionSpecification, MapGeoJSONFeature, MapMouseEvent, SymbolLayerSpecification } from 'maplibre-gl';
import type {
    CruiseClickEvent,
    PortClickEvent,
    PortRepository,
    SharedRouteTarget,
} from '../../application/ports';
import { ROUTE_DATA_BASE_URL } from '../../config/routeData';
import { getDrawerCenterOffset } from './drawerSpace';
import { getRouteLayerConfig, getRouteShareOverview, UNIFIED_PMTILES_PATH } from '../../config/routeLayers';
import { parseCruiseIds } from '../../domain/seaRoute';
import type { CruisePinProperties, GeoJsonFeature, PortCollection, PortProperties, RouteProperties } from '../../domain/seaRoute';
import { loadData } from '../data/dataLoader';
import { addAirportLayer, AIRPORT_LABEL_LAYER_ID, AIRPORT_LAYER_ID } from './airportLayerAdapter';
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
/** 港・観光周遊船の点のタイル */
const POINT_TILES_URL = `pmtiles://${UNIFIED_PMTILES_PATH}`;
/** 点を出し始めるズーム（タイルにもこのズームからしか入っていない） */
const POINT_MIN_ZOOM = 7;

type RouteFeature = GeoJsonFeature<RouteProperties>;

interface EventBinding {
    handleId: string;
    click: (event: MapMouseEvent) => void;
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

/** 港湾データ（点の表示には使わない。発着航路などを出すとき、最初の 1 回だけ読む） */
// 空港クリック時の通知先（空港の ID を渡す）
let airportClickHandler: (airportId: string) => void = () => {};

export function setAirportClickHandler(handler: ((airportId: string) => void) | null): void {
    airportClickHandler = handler ?? (() => {});
}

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
            offset: getDrawerCenterOffset(),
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
        addPortLayer();
        addPortClickEvent('geojson_port');
        return true;
    } else if (id === 'geojson_cruise') {
        addCruiseLayer();
        addPointClickEvent('geojson_cruise', (feature, coordinates) => {
            const { portId, portName, cruiseIds } = feature.properties as CruisePinProperties;
            cruiseClickHandler({ portId, portName, cruiseIds: parseCruiseIds(cruiseIds), coordinates });
        });
        return true;
    } else if (id === AIRPORT_LAYER_ID) {
        if (!await addAirportLayer()) return false;
        for (const id of [AIRPORT_LAYER_ID, AIRPORT_LABEL_LAYER_ID]) {
            addPointClickEvent(id, (feature) => airportClickHandler(String(feature.properties.id)));
        }
        return true;
    } else if (getRouteLayerConfig(id)) {
        return addSeaRouteLayer(id);
    } else {
        console.log('[Error] Layer not found : addGeoJsonLayer( ' + id + ' )');
        return false;
    }
}

function addCircleMarker(id: string, {
    size = 24,
    fillColor = '#ffffff',
    strokeColor = '#111111',
    strokeWidth = 3,
    /** 中心の点の直径（0 なら点なし） */
    dotSize = 0,
    dotColor = '#dc2626',
} = {}): void {
    if (map.hasImage(id)) return;

    // 高解像度の画面でもぼやけないよう 2 倍で描く
    const canvas = document.createElement('canvas');
    canvas.width = size * 2;
    canvas.height = size * 2;

    const context = canvas.getContext('2d');
    if (!context) return;
    context.scale(2, 2);

    const radius = (size - strokeWidth) / 2;
    const center = size / 2;

    context.beginPath();
    context.arc(center, center, radius, 0, Math.PI * 2);
    context.fillStyle = fillColor;
    context.fill();
    context.lineWidth = strokeWidth;
    context.strokeStyle = strokeColor;
    context.stroke();

    if (dotSize > 0) {
        context.beginPath();
        context.arc(center, center, dotSize / 2, 0, Math.PI * 2);
        context.fillStyle = dotColor;
        context.fill();
    }

    const imageData = context.getImageData(0, 0, size * 2, size * 2);
    map.addImage(id, imageData, { pixelRatio: 2 });
}

/** 丸のふちの色（黒は赤い点や航路と並ぶとぎらつくので、青みのグレーにする） */
const POINT_STROKE_COLOR = '#475569';

/**
 * 港（白い丸）と観光周遊船（白い丸に赤い点）の画像を追加する。背景地図を切り替えると画像が消えるので、そのときも呼ぶ
 */
export function addPointMarkers(): void {
    addCircleMarker('port_marker', { strokeColor: POINT_STROKE_COLOR });
    addCircleMarker('cruise_marker', { strokeColor: POINT_STROKE_COLOR, dotSize: 11, dotColor: '#dc2626' });
}

/** 港・観光周遊船の丸の拡大率（共通） */
const POINT_ICON_SIZE: ExpressionSpecification = ['interpolate', ['linear'], ['zoom'], 4, 0.3, 8, 0.45, 12, 0.55, 16, 0.7];

/** 港・観光周遊船の名前の見た目（共通。どちらも港の名前を出す） */
const POINT_TEXT_LAYOUT: NonNullable<SymbolLayerSpecification['layout']> = {
    'text-font': ['Noto Sans Regular'],
    'text-size': ['interpolate', ['linear'], ['zoom'], 8, 10, 14, 13],
    'text-radial-offset': ['interpolate', ['linear'], ['zoom'], 8, 0.7, 16, 0.9],
    'text-anchor': 'top',
};
const POINT_TEXT_PAINT: NonNullable<SymbolLayerSpecification['paint']> = {
    'text-color': '#111111',
    'text-halo-color': 'rgba(255,255,255,0.8)',
    'text-halo-width': 2,
};

function addPointLayer(id: string, sourceLayer: string, image: string, layout: SymbolLayerSpecification['layout'] = {}): void {
    addPointMarkers();
    map.addSource(id, { type: 'vector', url: POINT_TILES_URL });
    map.addLayer({
        id,
        type: 'symbol',
        source: id,
        'source-layer': sourceLayer,
        minzoom: POINT_MIN_ZOOM,
        layout: {
            'icon-image': image,
            'icon-size': POINT_ICON_SIZE,
            'text-field': ['step', ['zoom'], '', 8, ['coalesce', ['get', 'portName'], '']],
            ...POINT_TEXT_LAYOUT,
            ...layout,
        },
        paint: POINT_TEXT_PAINT,
    });
}

/** 港の丸。ズーム 8 から名前 */
function addPortLayer(): void {
    addPointLayer('geojson_port', 'port', 'port_marker');
}

/**
 * 観光周遊船のピン（乗り場ごとに 1 つ）。ズーム 8 から港の名前
 * 乗り場と同じ座標なので、港レイヤーより上に置いて（layerPriorities）港の丸の代わりに表示する
 */
function addCruiseLayer(): void {
    addPointLayer('geojson_cruise', 'seaRoute_cruise', 'cruise_marker', { 'text-optional': true });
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

    const onClick = (event: MapMouseEvent) => {
        const feature = findPointFeature(event.point);
        if (feature?.layer.id !== handleId) return;
        const coordinates = (feature.geometry as Point).coordinates;
        onFeatureClick(feature, [coordinates[0], coordinates[1]]);
    };
    const onMouseMove = () => { map.getCanvas().style.cursor = 'pointer'; };
    const onMouseLeave = () => { map.getCanvas().style.cursor = ''; };

    map.on('click', onClick);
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
        if (binding.click)     map.off('click',     binding.click);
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
    return findPointFeature(point) !== null;
}

/** 丸が小さいので、押せる範囲を見た目より周囲に広げる（px） */
const POINT_HIT_PADDING = 8;

/** 指定した画面座標の近くにある港・観光周遊船のうち、いちばん近いもの。同じ距離なら上のレイヤーを優先する */
function findPointFeature(point: { x: number; y: number }): MapGeoJSONFeature | null {
    const layers = Object.values(eventHandle)
        .map(b => b.handleId)
        .filter(layerId => layerId && map.getLayer(layerId));
    if (layers.length === 0) return null;
    const { x, y } = point;
    const features = map.queryRenderedFeatures([
        [x - POINT_HIT_PADDING, y - POINT_HIT_PADDING],
        [x + POINT_HIT_PADDING, y + POINT_HIT_PADDING],
    ], { layers });
    let nearest: MapGeoJSONFeature | null = null;
    let nearestDistance = Infinity;
    for (const feature of features) {
        const [lng, lat] = (feature.geometry as Point).coordinates;
        const projected = map.project([lng, lat]);
        const distance = (projected.x - x) ** 2 + (projected.y - y) ** 2;
        if (distance < nearestDistance) {
            nearest = feature;
            nearestDistance = distance;
        }
    }
    return nearest;
}
