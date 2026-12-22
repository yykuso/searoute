/** 埋め込み地図（港ページ・航路詳細ページ）の差し込み口に書いたデータを読むための共通処理 */
import type { MapBounds } from '../../application/ports';
import type { RoutePort } from '../../domain/routePage';

/** 壊れた JSON は undefined */
export function parseJson(text: string): unknown {
    try {
        return JSON.parse(text);
    } catch {
        return undefined;
    }
}

const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

export function isMapBounds(value: unknown): value is MapBounds {
    return Array.isArray(value) && value.length === 4 && value.every(isFiniteNumber);
}

export function isRoutePort(value: unknown): value is RoutePort {
    if (typeof value !== 'object' || value === null) return false;
    const port = value as Record<string, unknown>;
    return typeof port.name === 'string' && isFiniteNumber(port.lon) && isFiniteNumber(port.lat);
}

/** 港が全部入る範囲。港がなければ null */
export function portBounds(ports: RoutePort[]): MapBounds | null {
    if (ports.length === 0) return null;
    const lons = ports.map((port) => port.lon);
    const lats = ports.map((port) => port.lat);
    return [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)];
}
