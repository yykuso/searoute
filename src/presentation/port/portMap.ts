/**
 * 港ページ（/port/<placeId>/）の埋め込み地図の中身
 * プリレンダリング済みの #port-map の data-map を読み、発着する航路・その地名の乗り場（紺の丸）・行き先の乗り場（白い丸）と、
 * その全体が入る表示範囲を決める。描画は adapters/map/embeddedRouteMap
 */
import type { EmbeddedMapOptions } from '../../application/ports';
import { isRoutePort, parseJson, portBounds } from '../common/embeddedMapData';

const SINGLE_PORT_ZOOM = 12;
/** 乗り場が近いときに寄りすぎないようにする上限 */
const MAX_FIT_ZOOM = 13;

/** 読めない・乗り場がないときは null（地図を出さない） */
export function readPortMap(element: HTMLElement): EmbeddedMapOptions | null {
    const data = parseJson(element.dataset.map ?? '') as { routes?: unknown; ports?: unknown; destPorts?: unknown } | null | undefined;
    if (!data || !Array.isArray(data.ports) || !data.ports.every(isRoutePort)) return null;
    const destPorts = Array.isArray(data.destPorts) ? data.destPorts.filter(isRoutePort) : [];
    const routes = Array.isArray(data.routes)
        ? data.routes.filter((route) => typeof route?.routeId === 'string' && typeof route?.layer === 'string')
        : [];
    const bounds = portBounds([...data.ports, ...destPorts]);
    if (!bounds) return null;
    return {
        bounds,
        singlePointZoom: SINGLE_PORT_ZOOM,
        maxFitZoom: MAX_FIT_ZOOM,
        routes,
        lineWidth: 3,
        ports: [...destPorts, ...data.ports.map((port) => ({ ...port, here: true }))],
    };
}
