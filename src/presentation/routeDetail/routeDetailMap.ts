/**
 * 航路詳細ページ（/route/<routeId>/）の埋め込み地図の中身
 * プリレンダリング済みの #route-detail-map の data 属性を読み、その航路の線と発着港、表示範囲を決める
 * 描画は adapters/map/embeddedRouteMap
 */
import type { EmbeddedMapOptions } from '../../application/ports';
import { isMapBounds, isRoutePort, parseJson, portBounds } from '../common/embeddedMapData';

/** 港が 1 つだけ（境界の幅が 0）のときのズーム */
const SINGLE_PORT_ZOOM = 10;

/** 読めない（JSON 不正・routeId なし等）・範囲が決まらないときは null（地図を出さない） */
export function readRouteDetailMap(element: HTMLElement): EmbeddedMapOptions | null {
    const { routeId, sourceLayer, bbox: bboxText, ports: portsText } = element.dataset;
    if (!routeId || !sourceLayer) return null;

    const ports = parseJson(portsText ?? '[]');
    if (!Array.isArray(ports) || !ports.every(isRoutePort)) return null;

    // 不正な bbox は無視して港から範囲を作る
    const bbox = parseJson(bboxText ?? '');
    const bounds = isMapBounds(bbox) ? bbox : portBounds(ports);
    if (!bounds) return null;
    return {
        bounds,
        singlePointZoom: SINGLE_PORT_ZOOM,
        routes: [{ routeId, layer: sourceLayer }],
        lineWidth: 4,
        ports: ports.map(({ name, lon, lat }) => ({ name, lon, lat })),
    };
}
