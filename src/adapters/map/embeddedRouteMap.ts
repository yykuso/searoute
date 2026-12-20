/**
 * 航路詳細ページ・港ページに埋め込む地図
 * MapLibre・PMTiles を動的に読み込み、指定された航路の線と港だけを描く
 */
import type { EmbeddedMapOptions } from '../../application/ports';
import { ROUTE_DATA_BASE_URL } from '../../config/routeData';
import { addPortPoints, portMapPadding, transformPortMapRequest } from './portPoints';
import { buildRouteLineLayers } from './routeLineLayers';

const MAP_STYLE_URL = '/style/searoute-style.json';

/** 最大化ボタンの文言 */
const FULLSCREEN_LOCALE = {
    'FullscreenControl.Enter': '地図を最大化',
    'FullscreenControl.Exit': '最大化をやめる',
};

export async function renderEmbeddedRouteMap(element: HTMLElement, options: EmbeddedMapOptions): Promise<void> {
    const [maplibregl, { Protocol }, { default: workerUrl }] = await Promise.all([
        import('maplibre-gl'),
        import('pmtiles'),
        import('maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'),
        import('maplibre-gl/dist/maplibre-gl.css'),
    ]);
    maplibregl.setWorkerUrl(workerUrl);
    maplibregl.addProtocol('pmtiles', new Protocol().tile);

    const { bounds, singlePointZoom, maxFitZoom, routes, lineWidth, ports } = options;
    const [west, south, east, north] = bounds;
    const isPoint = west === east && south === north;
    const map = new maplibregl.Map({
        container: element,
        style: MAP_STYLE_URL,
        transformRequest: transformPortMapRequest,
        ...(isPoint
            ? { center: [west, south] as [number, number], zoom: singlePointZoom }
            : {
                bounds,
                fitBoundsOptions: {
                    padding: portMapPadding(element.clientWidth),
                    ...(maxFitZoom === undefined ? {} : { maxZoom: maxFitZoom }),
                },
            }),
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
        for (const layer of new Set(routes.map((route) => route.layer))) {
            const routeIds = routes.filter((route) => route.layer === layer).map((route) => route.routeId);
            for (const lineLayer of buildRouteLineLayers({
                id: `route-line-${layer}`,
                source: 'route',
                sourceLayer: layer,
                filter: ['in', ['to-string', ['get', 'routeId']], ['literal', routeIds]],
                width: lineWidth,
            })) {
                map.addLayer(lineLayer);
            }
        }
        addPortPoints(map, ports);
    });
}
