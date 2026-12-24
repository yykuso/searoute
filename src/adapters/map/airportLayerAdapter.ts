/**
 * 空港・航空路線レイヤー
 *
 * - geojson_airport: 路線のある空港の点（飛行機の印）。混み合うところは路線の多い空港を優先する
 * - geojson_airport-label: 空港の名前。印と同じ層だと、大きい空港の名前が隣の空港の印を隠すので分ける
 * - geojson_air_routes: 選んだ空港の路線の弧。航路のタップを邪魔しないよう、弧は押せない
 */
import type { Feature, FeatureCollection, LineString, Point } from 'geojson';
import type { GeoJSONSource } from 'maplibre-gl';
import type { AirRouteMapPort, AirRouteRepository } from '../../application/ports';
import { AIR_ROUTE_ATTRIBUTION } from '../../config/airRouteData';
import { AIR_ROUTE_COLORS } from '../../config/mapColors';
import { getAirportName, greatCircle } from '../../domain/airRoute';
import { airRouteRepository } from '../data/airRouteRepository';
import { map, waitForStyle } from './mapRegistry';

export const AIRPORT_LAYER_ID = 'geojson_airport';
/** 名前の層。空港の層と一緒に並べ替え・削除されるよう、同じ ID で始める */
export const AIRPORT_LABEL_LAYER_ID = `${AIRPORT_LAYER_ID}-label`;
export const AIR_ROUTES_LAYER_ID = 'geojson_air_routes';

const AIRPORT_COLOR = AIR_ROUTE_COLORS.domestic;
/** 24×24 の枠に描いた上向きの飛行機（自作） */
const PLANE_PATH = 'M12 3.2C12.9 3.2 13.4 4.4 13.4 5.8V9.4L20.4 13.8V15.8L13.4 13.6V17.4L15.6 19.1V20.6L12 19.6L8.4 20.6V19.1L10.6 17.4V13.6L3.6 15.8V13.8L10.6 9.4V5.8C10.6 4.4 11.1 3.2 12 3.2Z';

const emptyLines = (): FeatureCollection<LineString> => ({ type: 'FeatureCollection', features: [] });

/** 空港の印（紫の角丸に白い飛行機）。背景地図を切り替えると画像が消えるので、そのときも呼ぶ */
export function addAirportMarker(): void {
    if (map.hasImage('airport_marker')) return;
    const size = 24;
    const canvas = document.createElement('canvas');
    canvas.width = size * 2;
    canvas.height = size * 2;
    const context = canvas.getContext('2d');
    if (!context) return;
    context.scale(2, 2);
    context.beginPath();
    context.roundRect(1, 1, size - 2, size - 2, 6);
    context.fillStyle = AIRPORT_COLOR;
    context.fill();
    context.lineWidth = 2;
    context.strokeStyle = '#ffffff';
    context.stroke();
    context.fillStyle = '#ffffff';
    context.translate(size / 2, size / 2);
    context.scale(0.8, 0.8);
    context.translate(-size / 2, -size / 2);
    context.fill(new Path2D(PLANE_PATH));
    map.addImage('airport_marker', context.getImageData(0, 0, size * 2, size * 2), { pixelRatio: 2 });
}

/** 空港の点と、弧を入れる空のレイヤーを追加する。データを読めなければ追加しない */
export async function addAirportLayer(repository: AirRouteRepository = airRouteRepository): Promise<boolean> {
    let airports;
    try {
        airports = await repository.getAirports();
    } catch {
        return false;
    }
    // 空港を読んでいる間に、背景地図が切り替わっていることがある
    if (!map.getStyle()) await waitForStyle();
    if (map.getSource(AIRPORT_LAYER_ID)) return true;
    addAirportMarker();

    map.addSource(AIR_ROUTES_LAYER_ID, { type: 'geojson', data: emptyLines() });
    map.addLayer({
        id: AIR_ROUTES_LAYER_ID,
        type: 'line',
        source: AIR_ROUTES_LAYER_ID,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
            'line-color': ['get', 'color'],
            'line-width': ['interpolate', ['linear'], ['zoom'], 2, 0.8, 8, 2],
            'line-opacity': 0.6,
        },
    });

    map.addSource(AIRPORT_LAYER_ID, {
        type: 'geojson',
        attribution: AIR_ROUTE_ATTRIBUTION,
        data: {
            type: 'FeatureCollection',
            features: [...airports.values()].map((airport): Feature<Point> => ({
                type: 'Feature',
                properties: { id: airport.id, name: getAirportName(airport), routeCount: airport.routeCount },
                geometry: { type: 'Point', coordinates: airport.coordinates },
            })),
        },
    });
    // 上の層から先に場所を取るので、名前を先（下）に足す
    map.addLayer({
        id: AIRPORT_LABEL_LAYER_ID,
        type: 'symbol',
        source: AIRPORT_LAYER_ID,
        minzoom: 5,
        layout: {
            'symbol-sort-key': ['-', ['get', 'routeCount']],
            'text-field': ['get', 'name'],
            'text-font': ['Noto Sans Regular'],
            'text-size': ['interpolate', ['linear'], ['zoom'], 5, 10, 14, 13],
            // 自分の印とぶつかると名前が出ないので、印の外まで離す
            'text-radial-offset': 1.4,
            'text-padding': 1,
            'text-anchor': 'top',
        },
        paint: { 'text-color': '#4c1d95', 'text-halo-color': 'rgba(255,255,255,0.85)', 'text-halo-width': 2 },
    });
    map.addLayer({
        id: AIRPORT_LAYER_ID,
        type: 'symbol',
        source: AIRPORT_LAYER_ID,
        layout: {
            'icon-image': 'airport_marker',
            'icon-size': ['interpolate', ['linear'], ['zoom'], 2, 0.4, 4, 0.5, 6, 0.65, 12, 0.9],
            'icon-padding': 0,
            'symbol-sort-key': ['-', ['get', 'routeCount']],
        },
    });
    return true;
}

function setLines(data: FeatureCollection<LineString>): void {
    // 起動直後（地図の生成前）と、レイヤーを切ったあとは何もしない
    (map?.getSource?.(AIR_ROUTES_LAYER_ID) as GeoJSONSource | undefined)?.setData(data);
}

let hasLines = false;

export const airRouteMap: AirRouteMapPort = {
    showRoutes(from, destinations) {
        hasLines = true;
        setLines({
            type: 'FeatureCollection',
            // 後の線ほど上に描かれる。短くて隠れやすい国内線を上にする
            features: (['international', 'domestic'] as const).flatMap((kind) => destinations[kind].map((to): Feature<LineString> => ({
                type: 'Feature',
                properties: { color: AIR_ROUTE_COLORS[kind] },
                geometry: { type: 'LineString', coordinates: greatCircle(from, to) },
            }))),
        });
    },
    clearRoutes() {
        if (!hasLines) return;
        hasLines = false;
        setLines(emptyLines());
    },
};
