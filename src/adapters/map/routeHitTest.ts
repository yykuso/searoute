/**
 * 航路線のタップ判定（画面座標での最近傍選択）
 *
 * タップ点の周囲の候補から、線までの距離が最も近いものを選ぶ。
 * MapLibre に依存しない純関数にして、座標変換（project）は呼び出し側から渡す。
 */
import type { Geometry, Position } from 'geojson';

export interface ScreenPoint {
    x: number;
    y: number;
}

/** タッチ操作での当たり判定の半径（px） */
export const TOUCH_HIT_RADIUS = 14;
/** マウス操作での当たり判定の半径（px） */
export const MOUSE_HIT_RADIUS = 4;

/**
 * 当たり判定の半径を決める。
 * クリック元が touch/pen ならタッチ扱い、取れなければ (pointer: coarse) で判断する
 */
export function getHitRadius(
    originalEvent: unknown,
    isCoarsePointer: () => boolean,
): number {
    const pointerType = (originalEvent as { pointerType?: unknown } | null | undefined)?.pointerType;
    if (pointerType === 'touch' || pointerType === 'pen') return TOUCH_HIT_RADIUS;
    if (pointerType === 'mouse') return MOUSE_HIT_RADIUS;
    return isCoarsePointer() ? TOUCH_HIT_RADIUS : MOUSE_HIT_RADIUS;
}

/** 点 p から線分 ab までの距離 */
export function distanceToSegment(p: ScreenPoint, a: ScreenPoint, b: ScreenPoint): number {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lengthSq = dx * dx + dy * dy;
    let t = lengthSq === 0 ? 0 : ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function linesOf(geometry: Geometry | null | undefined): Position[][] {
    if (!geometry) return [];
    switch (geometry.type) {
        case 'LineString': return [geometry.coordinates];
        case 'MultiLineString': return geometry.coordinates;
        case 'Point': return [[geometry.coordinates]];
        case 'MultiPoint': return geometry.coordinates.map(c => [c]);
        case 'GeometryCollection': return geometry.geometries.flatMap(linesOf);
        default: return [];
    }
}

/** 画面上で点からジオメトリ（線）までの最短距離 */
export function distanceToGeometry(
    point: ScreenPoint,
    geometry: Geometry | null | undefined,
    project: (position: Position) => ScreenPoint,
): number {
    let best = Infinity;
    for (const line of linesOf(geometry)) {
        if (line.length === 0) continue;
        let prev = project(line[0]);
        if (line.length === 1) {
            best = Math.min(best, Math.hypot(point.x - prev.x, point.y - prev.y));
            continue;
        }
        for (let i = 1; i < line.length; i++) {
            const next = project(line[i]);
            best = Math.min(best, distanceToSegment(point, prev, next));
            prev = next;
        }
    }
    return best;
}

/**
 * 候補の中から点に最も近いものを返す（同じ距離なら先の候補を優先）
 */
export function pickNearest<T extends { geometry: Geometry | null | undefined }>(
    candidates: readonly T[],
    point: ScreenPoint,
    project: (position: Position) => ScreenPoint,
): T | null {
    let best: T | null = null;
    let bestDistance = Infinity;
    for (const candidate of candidates) {
        const distance = distanceToGeometry(point, candidate.geometry, project);
        if (distance < bestDistance) {
            best = candidate;
            bestDistance = distance;
        }
    }
    return best;
}

export interface RankedCandidate<T> {
    candidate: T;
    distance: number;
}

/** 候補を点に近い順に並べる（同じ距離なら元の順） */
export function rankByDistance<T extends { geometry: Geometry | null | undefined }>(
    candidates: readonly T[],
    point: ScreenPoint,
    project: (position: Position) => ScreenPoint,
): RankedCandidate<T>[] {
    return candidates
        .map((candidate, index) => ({ candidate, index, distance: distanceToGeometry(point, candidate.geometry, project) }))
        .sort((a, b) => a.distance - b.distance || a.index - b.index)
        .map(({ candidate, distance }) => ({ candidate, distance }));
}

/** 「近くの航路」として並べる距離の目安：最近傍の2倍以内、または4px以内 */
export const NEARBY_DISTANCE_RATIO = 2;
export const NEARBY_MIN_DISTANCE = 4;

/**
 * 近い順の候補から、最近傍と見分けにくいもの（＝切り替え候補）だけを残す。
 * 先頭（最近傍）は必ず残る
 */
export function filterNearby<T>(ranked: readonly RankedCandidate<T>[]): RankedCandidate<T>[] {
    if (ranked.length === 0) return [];
    const limit = Math.max(ranked[0].distance * NEARBY_DISTANCE_RATIO, NEARBY_MIN_DISTANCE);
    return ranked.filter((item, index) => index === 0 || item.distance <= limit);
}
