import { describe, expect, it } from 'vitest';
import {
    distanceToGeometry,
    distanceToSegment,
    filterNearby,
    getHitRadius,
    MOUSE_HIT_RADIUS,
    pickNearest,
    rankByDistance,
    TOUCH_HIT_RADIUS,
} from '../../../src/adapters/map/routeHitTest';

// 経緯度をそのまま画面座標とみなす
const identity = ([x, y]: number[]) => ({ x, y });

describe('getHitRadius', () => {
    it('タッチ操作なら広い半径を返す', () => {
        expect(getHitRadius({ pointerType: 'touch' }, () => false)).toBe(TOUCH_HIT_RADIUS);
    });

    it('マウス操作なら狭い半径を返す（タッチ端末でも）', () => {
        expect(getHitRadius({ pointerType: 'mouse' }, () => true)).toBe(MOUSE_HIT_RADIUS);
    });

    it('操作の種類が分からなければ pointer: coarse で判断する', () => {
        expect(getHitRadius({}, () => true)).toBe(TOUCH_HIT_RADIUS);
        expect(getHitRadius(undefined, () => false)).toBe(MOUSE_HIT_RADIUS);
    });
});

describe('distanceToSegment', () => {
    it('線分の途中への垂線の長さを返す', () => {
        expect(distanceToSegment({ x: 5, y: 3 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBe(3);
    });

    it('線分の外側では端点までの距離を返す', () => {
        expect(distanceToSegment({ x: 13, y: 4 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBe(5);
    });

    it('長さ0の線分は点として扱う', () => {
        expect(distanceToSegment({ x: 3, y: 4 }, { x: 0, y: 0 }, { x: 0, y: 0 })).toBe(5);
    });
});

describe('distanceToGeometry', () => {
    it('MultiLineString は各線のうち最も近い距離を返す', () => {
        const geometry = {
            type: 'MultiLineString' as const,
            coordinates: [[[0, 10], [10, 10]], [[0, 2], [10, 2]]],
        };
        expect(distanceToGeometry({ x: 5, y: 0 }, geometry, identity)).toBe(2);
    });

    it('ジオメトリが無ければ Infinity を返す', () => {
        expect(distanceToGeometry({ x: 0, y: 0 }, null, identity)).toBe(Infinity);
    });
});

describe('pickNearest', () => {
    it('タップ点に最も近い航路を選ぶ', () => {
        const far = { id: 'far', geometry: { type: 'LineString' as const, coordinates: [[0, 10], [20, 10]] } };
        const near = { id: 'near', geometry: { type: 'LineString' as const, coordinates: [[0, 1], [20, 1]] } };
        expect(pickNearest([far, near], { x: 10, y: 0 }, identity)?.id).toBe('near');
    });

    it('候補が無ければ null を返す', () => {
        expect(pickNearest([], { x: 0, y: 0 }, identity)).toBeNull();
    });
});

describe('rankByDistance / filterNearby', () => {
    const line = (id: string, y: number) => ({ id, geometry: { type: 'LineString' as const, coordinates: [[0, y], [20, y]] } });

    it('近い順に並べる', () => {
        const ranked = rankByDistance([line('c', 9), line('a', 1), line('b', 3)], { x: 10, y: 0 }, identity);
        expect(ranked.map(r => [r.candidate.id, r.distance])).toEqual([['a', 1], ['b', 3], ['c', 9]]);
    });

    it('最近傍の2倍より遠い候補は外す', () => {
        const ranked = rankByDistance([line('a', 3), line('b', 6), line('c', 7)], { x: 10, y: 0 }, identity);
        expect(filterNearby(ranked).map(r => r.candidate.id)).toEqual(['a', 'b']);
    });

    it('線の真上をタップしたときは4px以内の候補だけ残す', () => {
        const ranked = rankByDistance([line('a', 0), line('b', 4), line('c', 5)], { x: 10, y: 0 }, identity);
        expect(filterNearby(ranked).map(r => r.candidate.id)).toEqual(['a', 'b']);
    });

    it('候補が無ければ空配列', () => {
        expect(filterNearby([])).toEqual([]);
    });
});
