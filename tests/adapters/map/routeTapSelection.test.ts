import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    addSeaRouteLayer,
    findRouteAtPoint,
    findRoutesAtPoint,
    removeSeaRouteClickEvent,
    setCoarsePointerDetector,
    setRouteClickBlocker,
    setRouteClickHandler,
    setupPmtilesProtocol,
} from '../../../src/adapters/map/pmtilesLayerAdapter';
import { setMap } from '../../../src/adapters/map/mapRegistry';

const SOURCE_ID = 'geojson_sea_route';
const OUTLINE = `${SOURCE_ID}_outline`;

function routeFeature(routeId: string, y: number) {
    return {
        layer: { id: OUTLINE },
        properties: { routeId },
        // 経度をそのまま x、緯度を y とみなす（project は恒等変換）
        geometry: { type: 'LineString', coordinates: [[0, y], [100, y]] },
    };
}

// 航路のタップ判定（#158）
describe('航路のタップ判定', () => {
    let clickListeners: Array<(event: unknown) => void>;
    let queryRenderedFeatures: ReturnType<typeof vi.fn>;

    beforeEach(async () => {
        clickListeners = [];
        queryRenderedFeatures = vi.fn(() => []);
        setMap({
            addSource: vi.fn(),
            addLayer: vi.fn(),
            getLayer: vi.fn(() => ({})),
            setFilter: vi.fn(),
            getZoom: () => 10,
            getCanvas: () => ({ style: {} }),
            project: ([x, y]: number[]) => ({ x, y }),
            queryRenderedFeatures,
            on: vi.fn((event: string, ...args: unknown[]) => {
                if (event === 'click' && args.length === 1) clickListeners.push(args[0] as (event: unknown) => void);
            }),
            off: vi.fn(),
        } as never);
        setupPmtilesProtocol({
            windowRef: {
                pmtiles: { Protocol: class { tile() {} }, PMTiles: class {} },
                maplibregl: { addProtocol: vi.fn() },
            } as never,
        });
        await addSeaRouteLayer(SOURCE_ID);
    });

    afterEach(() => {
        removeSeaRouteClickEvent(SOURCE_ID);
        setRouteClickBlocker(null);
        setRouteClickHandler(null);
        setCoarsePointerDetector(null);
    });

    it('タッチでは周囲14pxの範囲から最も近い航路を選ぶ', () => {
        queryRenderedFeatures.mockReturnValue([routeFeature('far', 60), routeFeature('near', 47)]);

        const hit = findRouteAtPoint({ x: 50, y: 50 }, { pointerType: 'touch' });

        expect(queryRenderedFeatures).toHaveBeenCalledWith([[36, 36], [64, 64]], { layers: [OUTLINE] });
        expect(hit).toEqual({ sourceId: SOURCE_ID, properties: { routeId: 'near' } });
    });

    it('マウスでは周囲4pxで判定する', () => {
        findRouteAtPoint({ x: 50, y: 50 }, { pointerType: 'mouse' });

        expect(queryRenderedFeatures).toHaveBeenCalledWith([[46, 46], [54, 54]], { layers: [OUTLINE] });
    });

    it('クリックで最も近い航路を通知する', () => {
        const handler = vi.fn();
        setRouteClickHandler(handler);
        queryRenderedFeatures.mockReturnValue([routeFeature('near', 47)]);

        clickListeners.forEach(listener => listener({
            point: { x: 50, y: 50 },
            lngLat: { lng: 130, lat: 33 },
            originalEvent: { pointerType: 'touch' },
        }));

        expect(handler).toHaveBeenCalledTimes(1);
        expect(handler).toHaveBeenCalledWith({
            properties: { routeId: 'near' },
            sourceId: SOURCE_ID,
            lngLat: { lat: 33, lng: 130 },
            zoom: 10,
        });
    });

    it('港がタップされたときは航路を選ばない', () => {
        const handler = vi.fn();
        setRouteClickHandler(handler);
        setRouteClickBlocker(() => true);
        queryRenderedFeatures.mockReturnValue([routeFeature('near', 47)]);

        clickListeners.forEach(listener => listener({ point: { x: 50, y: 50 }, originalEvent: {} }));

        expect(handler).not.toHaveBeenCalled();
    });

    it('同じ航路は最も近い区間1件にまとめ、見分けにくい候補だけを近い順に返す', () => {
        queryRenderedFeatures.mockReturnValue([
            routeFeature('a', 46),
            routeFeature('b', 47),
            routeFeature('b', 48),
            routeFeature('far', 60),
        ]);

        const hits = findRoutesAtPoint({ x: 50, y: 50 }, { pointerType: 'touch' });

        expect(hits.map(h => h.properties.routeId)).toEqual(['b', 'a']);
    });

    it('近くに複数の航路があればクリック時に候補も渡す', () => {
        const handler = vi.fn();
        setRouteClickHandler(handler);
        queryRenderedFeatures.mockReturnValue([routeFeature('a', 47), routeFeature('b', 53)]);

        clickListeners.forEach(listener => listener({ point: { x: 50, y: 50 }, originalEvent: { pointerType: 'touch' } }));

        expect(handler.mock.calls[0][0].nearbyRoutes.map((r: { properties: { routeId: string } }) => r.properties.routeId))
            .toEqual(['a', 'b']);
    });

    it('候補が1つならクリック時の候補は渡さない', () => {
        const handler = vi.fn();
        setRouteClickHandler(handler);
        queryRenderedFeatures.mockReturnValue([routeFeature('a', 47)]);

        clickListeners.forEach(listener => listener({ point: { x: 50, y: 50 }, originalEvent: { pointerType: 'touch' } }));

        expect(handler.mock.calls[0][0].nearbyRoutes).toBeUndefined();
    });
});
