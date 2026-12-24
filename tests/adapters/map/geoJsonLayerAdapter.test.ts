import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/adapters/map/pmtilesLayerAdapter', () => ({
    addSeaRouteLayer: vi.fn(),
    animateToRouteBounds: vi.fn(),
    calculateBounds: vi.fn(() => null),
    calculateFitBoundsPadding: vi.fn(),
    findRouteAtPoint: vi.fn(() => null),
    highlightRoute: vi.fn(),
    loadRouteDetails: vi.fn(async () => ({})),
    queryRouteFeatures: vi.fn(),
    removeRouteHighlight: vi.fn(),
    removeSeaRouteClickEvent: vi.fn(),
    setRouteFilters: vi.fn(),
    toggleSuspendedRoutes: vi.fn(),
}));
import {
    animateToRouteBounds,
    calculateBounds,
    calculateFitBoundsPadding,
    highlightRoute,
    loadRouteDetails,
    queryRouteFeatures,
} from '../../../src/adapters/map/pmtilesLayerAdapter';
import { addGeoJsonLayer, focusSharedRoute, setCruiseClickHandler } from '../../../src/adapters/map/geoJsonLayerAdapter';
import { setMap } from '../../../src/adapters/map/mapRegistry';

// 旧 initShareFromUrl の航路復元のうち地図操作部分（ドロワー表示は application の drawerUseCases.restoreFromUrl）
describe('focusSharedRoute', () => {
    let mapRef;

    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(loadRouteDetails).mockResolvedValue({});
        mapRef = {};
        setMap(mapRef);
    });

    it('一覧から共有された航路の全区間を強調表示する', async () => {
        const matchingFeatures = [
            {
                type: 'Feature',
                properties: { routeId: 42, businessName: 'Example Ferry' },
                geometry: { type: 'LineString', coordinates: [[130, 33], [131, 34]] },
            },
            {
                type: 'Feature',
                properties: { routeId: 42, businessName: 'Example Ferry' },
                geometry: { type: 'LineString', coordinates: [[131, 34], [132, 35]] },
            },
        ];
        vi.mocked(queryRouteFeatures).mockReturnValue({
            type: 'FeatureCollection',
            features: matchingFeatures,
        });
        vi.mocked(calculateBounds).mockReturnValue({ minLng: 130, minLat: 33, maxLng: 132, maxLat: 35 });
        vi.mocked(calculateFitBoundsPadding).mockReturnValue({ top: 50, left: 414, right: 50, bottom: 50 });

        const result = await focusSharedRoute({ routeId: 42, sourceId: 'geojson_sea_route' });

        expect(calculateFitBoundsPadding).toHaveBeenCalledWith({ reserveDrawerSpace: true });
        expect(animateToRouteBounds).toHaveBeenCalledWith(
            mapRef,
            { minLng: 130, minLat: 33, maxLng: 132, maxLat: 35 },
            { top: 50, left: 414, right: 50, bottom: 50 },
        );
        expect(highlightRoute).toHaveBeenCalledWith('geojson_sea_route', { routeId: 42 });
        expect(result).toEqual(matchingFeatures);
    });

    it('詳細JSONにbboxがあれば概観へジャンプせず直接bboxへ移動してから強調する', async () => {
        const matchingFeatures = [{
            type: 'Feature',
            properties: { routeId: 42 },
            geometry: { type: 'LineString', coordinates: [[141.1, 45.3], [141.7, 45.4]] },
        }];
        const order: string[] = [];
        mapRef.jumpTo = vi.fn();
        mapRef.once = vi.fn((_event, cb) => cb());
        vi.mocked(loadRouteDetails).mockResolvedValue({ bbox: [141.04, 45.24, 141.71, 45.47] });
        vi.mocked(calculateFitBoundsPadding).mockReturnValue({ top: 50, left: 414, right: 50, bottom: 50 });
        vi.mocked(animateToRouteBounds).mockImplementation(() => { order.push('fly'); return true; });
        vi.mocked(queryRouteFeatures).mockImplementation(() => {
            order.push('query');
            return { type: 'FeatureCollection', features: matchingFeatures };
        });

        const result = await focusSharedRoute({ routeId: 42, sourceId: 'geojson_sea_route' });

        expect(loadRouteDetails).toHaveBeenCalledWith(42, 'geojson_sea_route');
        expect(mapRef.jumpTo).not.toHaveBeenCalled();
        expect(animateToRouteBounds).toHaveBeenCalledTimes(1);
        expect(animateToRouteBounds).toHaveBeenCalledWith(
            mapRef,
            { minLng: 141.04, minLat: 45.24, maxLng: 141.71, maxLat: 45.47 },
            { top: 50, left: 414, right: 50, bottom: 50 },
        );
        expect(order[0]).toBe('fly');
        expect(highlightRoute).toHaveBeenCalledWith('geojson_sea_route', { routeId: 42 });
        expect(result).toEqual(matchingFeatures);
    });
});

describe('港・観光周遊船のレイヤー', () => {
    function createMap() {
        const handlers: Array<(event: unknown) => void> = [];
        return {
            handlers,
            hasImage: () => true,
            addSource: vi.fn(),
            addLayer: vi.fn(),
            getLayer: () => ({}),
            getCanvas: () => ({ style: {} }),
            on: vi.fn((type: string, ...args: unknown[]) => { if (type === 'click') handlers.push(args[0] as never); }),
            off: vi.fn(),
            project: ([x, y]: number[]) => ({ x, y }),
            queryRenderedFeatures: vi.fn(() => [] as unknown[]),
        };
    }

    it.each([['geojson_port', 'port'], ['geojson_cruise', 'seaRoute_cruise']])('%s は PMTiles の %s をズーム 7 から描く', async (id, sourceLayer) => {
        const mapRef = createMap();
        setMap(mapRef as never);
        await addGeoJsonLayer(id);
        expect(mapRef.addSource).toHaveBeenCalledWith(id, { type: 'vector', url: 'pmtiles://https://pmtiles.searoute.info/searoute.pmtiles' });
        expect(mapRef.addLayer).toHaveBeenCalledWith(expect.objectContaining({ id, source: id, 'source-layer': sourceLayer, minzoom: 7 }));
    });

    it('周遊船のピンを押すと、その乗り場の周遊船の ID を渡す', async () => {
        const mapRef = createMap();
        setMap(mapRef as never);
        const onClick = vi.fn();
        setCruiseClickHandler(onClick);
        await addGeoJsonLayer('geojson_cruise');
        mapRef.queryRenderedFeatures.mockReturnValue([{
            layer: { id: 'geojson_cruise' },
            properties: { portId: 'JP13001', portName: '日本橋', cruiseIds: 'CRJP13001,CRJP13002' },
            geometry: { type: 'Point', coordinates: [139.77, 35.68] },
        }]);
        mapRef.handlers[0]({ point: { x: 139, y: 35 } });
        expect(onClick).toHaveBeenCalledWith({ portId: 'JP13001', portName: '日本橋', cruiseIds: ['CRJP13001', 'CRJP13002'], coordinates: [139.77, 35.68] });
    });
});
