/**
 * 空港・航空路線レイヤー
 *
 * - geojson_airport: 路線のある空港の点（飛行機の印）。混み合うところは路線の多い空港を優先する
 * - geojson_air_routes: 選んだ空港の路線の弧。航路のタップを邪魔しないよう、弧は押せない
 */
import type { Feature, FeatureCollection, LineString, Point } from 'geojson';
import type { GeoJSONSource } from 'maplibre-gl';
import type { AirRouteMapPort, AirRouteRepository } from '../../application/ports';
import { AIR_ROUTE_ATTRIBUTION } from '../../config/airRouteData';
import { getAirportName, greatCircle } from '../../domain/airRoute';
import { airRouteRepository } from '../data/airRouteRepository';
import { map } from './mapRegistry';

export const AIRPORT_LAYER_ID = 'geojson_airport';
export const AIR_ROUTES_LAYER_ID = 'geojson_air_routes';

const AIRPORT_COLOR = '#7c3aed';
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
    if (map.getSource(AIRPORT_LAYER_ID)) return true;
    addAirportMarker();

    map.addSource(AIR_ROUTES_LAYER_ID, { type: 'geojson', data: emptyLines() });
    map.addLayer({
        id: AIR_ROUTES_LAYER_ID,
        type: 'line',
        source: AIR_ROUTES_LAYER_ID,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
            'line-color': AIRPORT_COLOR,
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
    map.addLayer({
        id: AIRPORT_LAYER_ID,
        type: 'symbol',
        source: AIRPORT_LAYER_ID,
        layout: {
            'icon-image': 'airport_marker',
            'icon-size': ['interpolate', ['linear'], ['zoom'], 2, 0.45, 6, 0.65, 12, 0.9],
            'symbol-sort-key': ['-', ['get', 'routeCount']],
            'text-field': ['step', ['zoom'], '', 5, ['get', 'name']],
            'text-font': ['Noto Sans Regular'],
            'text-size': ['interpolate', ['linear'], ['zoom'], 5, 10, 14, 13],
            'text-radial-offset': 0.9,
            'text-anchor': 'top',
            'text-optional': true,
        },
        paint: { 'text-color': '#4c1d95', 'text-halo-color': 'rgba(255,255,255,0.85)', 'text-halo-width': 2 },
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
            features: destinations.map((to) => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: greatCircle(from, to) } })),
        });
    },
    clearRoutes() {
        if (!hasLines) return;
        hasLines = false;
        setLines(emptyLines());
    },
};
