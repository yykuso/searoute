/**
 * 港ページ（/port/<placeId>/）の埋め込み地図
 * プリレンダリング済みの #port-map の data-map を読み、MapLibre・PMTiles を動的に読み込んで
 * 発着する航路の線と、その地名の乗り場（赤）・行き先の乗り場（青）を表示する。表示範囲は航路の全体が入るようにする
 */
import { ROUTE_DATA_BASE_URL } from '../../config/routeData';
import { DEST_COLOR, HERE_COLOR } from './portMapColors';
import { buildRouteLineLayers } from '../common/routeLineLayers';

interface MapPort {
    name: string;
    lon: number;
    lat: number;
}

export interface PortMapOptions {
    routes: Array<{ routeId: string; layer: string }>;
    ports: MapPort[];
    destPorts: MapPort[];
}

type Bounds = [number, number, number, number];

const MAP_STYLE_URL = '/style/maptiler-basic-ja-custom.json';
const SINGLE_PORT_ZOOM = 12;
/** 乗り場が近いときに寄りすぎないようにする上限 */
const MAX_FIT_ZOOM = 13;
const FULLSCREEN_LOCALE = {
    'FullscreenControl.Enter': '地図を最大化',
    'FullscreenControl.Exit': '最大化をやめる',
};

const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

function isPort(value: unknown): value is MapPort {
    if (typeof value !== 'object' || value === null) return false;
    const port = value as Record<string, unknown>;
    return typeof port.name === 'string' && isFiniteNumber(port.lon) && isFiniteNumber(port.lat);
}

/** #port-map の data-map を読む。壊れていれば null */
export function readPortMapOptions(element: HTMLElement): PortMapOptions | null {
    let data: unknown;
    try {
        data = JSON.parse(element.dataset.map ?? '');
    } catch {
        return null;
    }
    const options = data as Partial<PortMapOptions> | null;
    if (!options || !Array.isArray(options.ports) || !options.ports.every(isPort)) return null;
    const destPorts = Array.isArray(options.destPorts) ? options.destPorts.filter(isPort) : [];
    const routes = Array.isArray(options.routes)
        ? options.routes.filter((route) => typeof route?.routeId === 'string' && typeof route?.layer === 'string')
        : [];
    return { routes, ports: options.ports, destPorts };
}

/** 乗り場（その地名と行き先）が全部入る範囲。乗り場がなければ null */
export function portMapBounds({ ports, destPorts }: Pick<PortMapOptions, 'ports' | 'destPorts'>): Bounds | null {
    const all = [...ports, ...destPorts];
    if (all.length === 0) return null;
    const lons = all.map((port) => port.lon);
    const lats = all.map((port) => port.lat);
    return [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)];
}

export async function mountPortMap(element: HTMLElement | null): Promise<void> {
    if (!element) return;
    const options = readPortMapOptions(element);
    if (!options) return;
    const bounds = portMapBounds(options);
    if (!bounds) return;
    try {
        await renderPortMap(element, options, bounds);
    } catch (error) {
        element.hidden = true;
        console.warn('港ページの地図を表示できませんでした', error);
    }
}

function createLabel(text: string, here: boolean): HTMLElement {
    const label = document.createElement('div');
    label.className = here ? 'route-detail-port-label port-map-label-here' : 'route-detail-port-label';
    label.textContent = text;
    return label;
}

async function renderPortMap(element: HTMLElement, options: PortMapOptions, bounds: Bounds): Promise<void> {
    const [maplibregl, { Protocol }, { default: workerUrl }] = await Promise.all([
        import('maplibre-gl'),
        import('pmtiles'),
        import('maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'),
        import('maplibre-gl/dist/maplibre-gl.css'),
    ]);
    maplibregl.setWorkerUrl(workerUrl);
    maplibregl.addProtocol('pmtiles', new Protocol().tile);

    const [west, south, east, north] = bounds;
    const isPoint = west === east && south === north;
    const map = new maplibregl.Map({
        container: element,
        style: MAP_STYLE_URL,
        ...(isPoint
            ? { center: [west, south] as [number, number], zoom: SINGLE_PORT_ZOOM }
            : { bounds, fitBoundsOptions: { padding: { top: 64, bottom: 32, left: 48, right: 48 }, maxZoom: MAX_FIT_ZOOM } }),
        // 最大化している間は FullscreenControl が cooperativeGestures を外し、戻すと元に戻す
        cooperativeGestures: true,
        attributionControl: { compact: true },
        locale: FULLSCREEN_LOCALE,
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    // 全画面 API がない環境（iPhone の Safari など）では CSS で画面いっぱいに広げる
    map.addControl(new maplibregl.FullscreenControl(), 'top-right');

    map.on('load', () => {
        map.addSource('route', { type: 'vector', url: `pmtiles://${ROUTE_DATA_BASE_URL}/searoute.pmtiles` });
        const layers = [...new Set(options.routes.map((route) => route.layer))];
        for (const layer of layers) {
            const routeIds = options.routes.filter((route) => route.layer === layer).map((route) => route.routeId);
            for (const lineLayer of buildRouteLineLayers({
                id: `route-line-${layer}`,
                source: 'route',
                sourceLayer: layer,
                filter: ['in', ['to-string', ['get', 'routeId']], ['literal', routeIds]],
                width: 3,
            })) {
                map.addLayer(lineLayer);
            }
        }
        // 行き先を先に置き、その地名の乗り場を上に重ねる
        for (const port of options.destPorts) {
            new maplibregl.Marker({ color: DEST_COLOR, scale: 0.7 }).setLngLat([port.lon, port.lat]).addTo(map);
            new maplibregl.Marker({ element: createLabel(port.name, false), anchor: 'bottom', offset: [0, -26] }).setLngLat([port.lon, port.lat]).addTo(map);
        }
        for (const port of options.ports) {
            new maplibregl.Marker({ color: HERE_COLOR, scale: 0.8 }).setLngLat([port.lon, port.lat]).addTo(map);
            new maplibregl.Marker({ element: createLabel(port.name, true), anchor: 'bottom', offset: [0, -30] }).setLngLat([port.lon, port.lat]).addTo(map);
        }
    });
}
