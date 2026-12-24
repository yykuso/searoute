import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    buildRouteHighlightFilter,
    disposePmtilesLayers,
    initPmtilesLayers,
    queryRouteFeatures,
    toPlainGeoJsonFeature,
    zoomToRoute,
} from '../../../src/adapters/map/pmtilesLayerAdapter';
import { setMap } from '../../../src/adapters/map/mapRegistry';

describe('PMTiles航路featureの変換', () => {
    it('MapLibre固有情報を含まないplain GeoJSON Featureへ変換する', () => {
        class MapFeature {
            constructor() {
                this.canonical = { z: 8, x: 227, y: 99 };
            }

            toJSON() {
                return {
                    type: 'Feature',
                    id: 10101,
                    properties: { routeId: '10101', color: '#0055aa' },
                    geometry: {
                        type: 'LineString',
                        coordinates: [[130, 33], [131, 34]],
                    },
                    canonical: this.canonical,
                };
            }
        }

        const result = toPlainGeoJsonFeature(new MapFeature());

        expect(result).toEqual({
            type: 'Feature',
            id: 10101,
            properties: { routeId: '10101', color: '#0055aa' },
            geometry: {
                type: 'LineString',
                coordinates: [[130, 33], [131, 34]],
            },
        });
        expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
    });

    it('querySourceFeaturesの結果を変換して返す', () => {
        const querySourceFeatures = vi.fn(() => [{
            canonical: { z: 8, x: 227, y: 99 },
            toJSON: () => ({
                type: 'Feature',
                properties: { routeId: '10101' },
                geometry: { type: 'LineString', coordinates: [[130, 33], [131, 34]] },
                canonical: { z: 8, x: 227, y: 99 },
            }),
        }]);
        setMap({ querySourceFeatures });

        const result = queryRouteFeatures('geojson_sea_route');

        expect(querySourceFeatures).toHaveBeenCalledWith(
            'geojson_sea_route',
            { sourceLayer: 'seaRoute' },
        );
        expect(result.features[0]).not.toHaveProperty('canonical');
        expect(result.features[0]).not.toHaveProperty('toJSON');
    });
});

describe('航路選択時の移動', () => {
    it('詳細JSONのbboxを使って航路全体へアニメーションする', async () => {
        const cameraForBounds = vi.fn(() => ({ center: [130.5, 33.5], zoom: 8 }));
        const flyTo = vi.fn();
        const addSource = vi.fn();
        const addLayer = vi.fn();
        const firstRouteFragment = {
            type: 'Feature',
            properties: { routeId: '10101' },
            geometry: { type: 'LineString', coordinates: [[141.2, 45.3], [141.3, 45.4]] },
        };
        vi.stubGlobal('document', { getElementById: vi.fn(() => null) });
        setMap({
            querySourceFeatures: vi.fn()
                .mockReturnValueOnce([firstRouteFragment]),
            cameraForBounds,
            flyTo,
            getLayer: vi.fn(() => null),
            getSource: vi.fn(() => null),
            addSource,
            addLayer,
        });

        await zoomToRoute(
            { routeId: '10101', sourceId: 'geojson_sea_route' },
            { loadDetails: vi.fn(async () => ({ bbox: [141.04, 45.24, 141.71, 45.47] })) },
        );

        expect(cameraForBounds).toHaveBeenCalledWith(
            [[141.04, 45.24], [141.71, 45.47]],
            { padding: { top: 50, left: 50, right: 50, bottom: 50 } },
        );
        expect(flyTo).toHaveBeenCalledWith(
            {
                center: [130.5, 33.5],
                zoom: 8,
                duration: 2000,
                curve: 1.42,
                essential: true,
            },
        );
        // タイルのまま描く（切れた線を集めて GeoJSON で描くと、タイルの境目が二重に塗られる）
        expect(addSource).toHaveBeenCalledWith('route-highlight', {
            type: 'vector',
            url: expect.stringMatching(/^pmtiles:\/\/.*searoute\.pmtiles$/),
        });
        expect(addLayer).toHaveBeenCalledWith(expect.objectContaining({
            id: 'route-highlight-line',
            source: 'route-highlight',
            'source-layer': 'seaRoute',
            filter: ['==', ['to-string', ['get', 'routeId']], '10101'],
        }));
        vi.unstubAllGlobals();
    });

    it.each([
        ['詳細JSONにbboxがない', async () => ({})],
        ['詳細JSON自体を取得できない', async () => { throw new Error('not found'); }],
    ])('%s場合は表示中featureの境界へフォールバックする', async (_label, loadDetails) => {
        const cameraForBounds = vi.fn(() => ({ center: [130.5, 33.5], zoom: 8 }));
        const once = vi.fn();
        vi.stubGlobal('document', { getElementById: vi.fn(() => null) });
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        setMap({
            querySourceFeatures: vi.fn(() => [{
                type: 'Feature',
                properties: { routeId: '10101' },
                geometry: { type: 'LineString', coordinates: [[130, 33], [131, 34]] },
            }]),
            cameraForBounds,
            flyTo: vi.fn(),
            once,
            getLayer: vi.fn(() => null),
            getSource: vi.fn(() => null),
            addSource: vi.fn(),
            addLayer: vi.fn(),
        });

        await expect(zoomToRoute(
            { routeId: '10101', sourceId: 'geojson_sea_route' },
            { loadDetails },
        )).resolves.toBeUndefined();

        expect(cameraForBounds).toHaveBeenCalledWith(
            [[130, 33], [131, 34]],
            { padding: { top: 50, left: 50, right: 50, bottom: 50 } },
        );
        expect(once).not.toHaveBeenCalled();
        vi.unstubAllGlobals();
    });
});

describe('強調する航路の条件', () => {
    it('区間・航路名でも絞り込める', () => {
        expect(buildRouteHighlightFilter({ routeId: 7, lineId: 2 })).toEqual([
            'all',
            ['==', ['to-string', ['get', 'routeId']], '7'],
            ['==', ['to-string', ['get', 'lineId']], '2'],
        ]);
        expect(buildRouteHighlightFilter({ routeName: 'A～B' })).toEqual(['==', ['to-string', ['get', 'routeName']], 'A～B']);
    });
});

describe('PMTilesレイヤーのライフサイクル', () => {
    afterEach(() => disposePmtilesLayers());

    it('明示初期化時に詳細ドロワーのサイズ監視を開始する', () => {
        const drawerElement = {};
        const observe = vi.fn();
        const disconnect = vi.fn();
        const documentRef = {
            getElementById: vi.fn(() => drawerElement),
        };
        const ResizeObserverImpl = vi.fn(function ResizeObserver(callback) {
            this.observe = observe;
            this.disconnect = disconnect;
            callback([{ contentRect: { width: 320, height: 240 } }]);
        });

        expect(initPmtilesLayers({ documentRef, ResizeObserverImpl })).toBe(true);
        expect(initPmtilesLayers({ documentRef, ResizeObserverImpl })).toBe(false);
        expect(documentRef.getElementById).toHaveBeenCalledWith('detail-drawer');
        expect(observe).toHaveBeenCalledWith(drawerElement);
        expect(disposePmtilesLayers()).toBe(true);
        expect(disconnect).toHaveBeenCalledOnce();
    });

    it('監視対象がなければ初期化しない', () => {
        const documentRef = { getElementById: () => null };

        expect(initPmtilesLayers({ documentRef, ResizeObserverImpl: vi.fn() })).toBe(false);
    });
});