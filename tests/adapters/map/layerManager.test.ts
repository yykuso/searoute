import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/adapters/map/geoJsonLayerAdapter', () => ({
    addGeoJsonLayer: vi.fn().mockResolvedValue(true),
    addPointMarkers: vi.fn(),
    removeClickEvent: vi.fn(),
}));

import { addGeoJsonLayer, removeClickEvent } from '../../../src/adapters/map/geoJsonLayerAdapter';
import { setMap } from '../../../src/adapters/map/mapRegistry';
import { mapStyle } from '../../../src/config/mapStyles';
import {
    addOverLayer,
    getCurrentMapStyleUrl,
    getMapStyle,
    isLayerActive,
    removeOverLayer,
    updateBaseMap,
} from '../../../src/adapters/map/layerManager';

function createFakeMap({ layers = [] } = {}) {
    return {
        setStyle: vi.fn(),
        once: vi.fn((_event, callback) => callback()),
        getSource: vi.fn(() => true),
        isSourceLoaded: vi.fn(() => true),
        getStyle: vi.fn(() => ({ layers })),
        moveLayer: vi.fn(),
        removeLayer: vi.fn(),
        removeSource: vi.fn(),
        addSource: vi.fn(),
        addLayer: vi.fn(),
    };
}

let fakeMap;

describe('layerManager', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        addGeoJsonLayer.mockResolvedValue(true);
        fakeMap = createFakeMap();
        setMap(fakeMap);
    });

    it('addOverLayer はタイルレイヤーを追加し状態を更新する', async () => {
        await addOverLayer('tile_gsi_photo');

        expect(fakeMap.addSource).toHaveBeenCalled();
        expect(isLayerActive('tile_gsi_photo')).toBe(true);
    });

    it('addOverLayer はGeoJSONレイヤー追加が失敗した場合は状態を変更しない', async () => {
        addGeoJsonLayer.mockResolvedValueOnce(false);

        await addOverLayer('geojson_test_add_failure');

        expect(isLayerActive('geojson_test_add_failure')).toBe(false);
    });

    it('同じレイヤーを二重に追加しようとした場合は何もしない', async () => {
        await addOverLayer('tile_gsi_relief');
        const addSourceCount = fakeMap.addSource.mock.calls.length;
        await addOverLayer('tile_gsi_relief');

        expect(fakeMap.addSource.mock.calls.length).toBe(addSourceCount);
        expect(isLayerActive('tile_gsi_relief')).toBe(true);
    });

    it('同じレイヤーの追加が進行中の場合は先行処理を共有する', async () => {
        let completeAdd;
        addGeoJsonLayer.mockImplementationOnce(() => new Promise((resolve) => {
            completeAdd = resolve;
        }));

        const firstAdd = addOverLayer('geojson_concurrent_add');
        const secondAdd = addOverLayer('geojson_concurrent_add');

        expect(addGeoJsonLayer).toHaveBeenCalledTimes(1);
        completeAdd(true);
        await Promise.all([firstAdd, secondAdd]);

        expect(isLayerActive('geojson_concurrent_add')).toBe(true);
        expect(fakeMap.once).toHaveBeenCalledTimes(1);
    });

    it('removeOverLayer は登録済みレイヤーを削除する', async () => {
        await addOverLayer('geojson_test_remove_ok');

        await removeOverLayer('geojson_test_remove_ok');

        expect(removeClickEvent).toHaveBeenCalledWith('geojson_test_remove_ok');
        expect(isLayerActive('geojson_test_remove_ok')).toBe(false);
    });

    it('背景地図の切り替え中は、スタイルの読み込みを待ってから追加・削除する', async () => {
        let onStyleLoad;
        const startSwitching = () => {
            fakeMap.getStyle.mockReturnValue(undefined);
            fakeMap.once.mockImplementationOnce((event, callback) => { onStyleLoad = { event, callback }; });
        };
        const finishSwitching = () => {
            expect(onStyleLoad.event).toBe('style.load');
            fakeMap.getStyle.mockReturnValue({ layers: [{ id: 'geojson_test_switching' }] });
            onStyleLoad.callback();
        };

        startSwitching();
        const adding = addOverLayer('geojson_test_switching');
        expect(addGeoJsonLayer).not.toHaveBeenCalled();
        finishSwitching();
        await adding;
        expect(addGeoJsonLayer).toHaveBeenCalledWith('geojson_test_switching');

        startSwitching();
        const removing = removeOverLayer('geojson_test_switching');
        expect(fakeMap.removeLayer).not.toHaveBeenCalled();
        finishSwitching();
        await removing;
        expect(fakeMap.removeLayer).toHaveBeenCalledWith('geojson_test_switching');
        expect(isLayerActive('geojson_test_switching')).toBe(false);
    });

    describe('背景地図の読み込みが終わらない（idle にならない）とき', () => {
        let onIdle;

        beforeEach(() => {
            onIdle = [];
            fakeMap.once.mockImplementation((_event, callback) => { onIdle.push(callback); });
        });

        it('追加したレイヤーをすぐ削除できる', async () => {
            await addOverLayer('geojson_test_no_idle');
            expect(isLayerActive('geojson_test_no_idle')).toBe(true);

            await removeOverLayer('geojson_test_no_idle');

            expect(isLayerActive('geojson_test_no_idle')).toBe(false);
            expect(fakeMap.removeSource).toHaveBeenCalledWith('geojson_test_no_idle');
        });

        it('待っている間に削除したレイヤーは、あとで idle になっても表示順の更新に含めない', async () => {
            fakeMap.getStyle.mockReturnValue({ layers: [{ id: 'geojson_port' }, { id: 'geojson_cruise' }] });
            await addOverLayer('geojson_port');
            await addOverLayer('geojson_cruise');
            await removeOverLayer('geojson_port');

            onIdle.forEach((callback) => callback());

            expect(fakeMap.moveLayer).toHaveBeenCalledWith('geojson_cruise');
            expect(fakeMap.moveLayer).not.toHaveBeenCalledWith('geojson_port');
            await removeOverLayer('geojson_cruise');
        });
    });

    it('removeOverLayer は未登録のレイヤーに対しては何もしない', async () => {
        await removeOverLayer('geojson_test_never_added');

        expect(removeClickEvent).not.toHaveBeenCalled();
    });

    it('updateBaseMap はスタイルを変更する', () => {
        updateBaseMap(mapStyle.OSM_PLANET_MAP);

        expect(getCurrentMapStyleUrl()).toBe(getMapStyle(mapStyle.OSM_PLANET_MAP));
    });

    it('updateBaseMap は同一スタイルへの変更を繰り返しても何もしない', () => {
        updateBaseMap(mapStyle.OTM_MAP);
        vi.clearAllMocks();

        updateBaseMap(mapStyle.OTM_MAP);

        expect(fakeMap.setStyle).not.toHaveBeenCalled();
    });

    it('弧と空港の点は、船の航路・港・周遊船より上に置き、切ると弧も消す', async () => {
        fakeMap = createFakeMap({ layers: [{ id: 'geojson_airport' }, { id: 'geojson_air_routes' }, { id: 'geojson_sea_route-solidline' }, { id: 'geojson_port' }, { id: 'geojson_cruise' }] });
        setMap(fakeMap);
        await addOverLayer('geojson_sea_route');
        await addOverLayer('geojson_port');
        await addOverLayer('geojson_cruise');
        fakeMap.moveLayer.mockClear();
        await addOverLayer('geojson_airport');
        expect(fakeMap.moveLayer.mock.calls.map(([id]) => id)).toEqual(['geojson_sea_route-solidline', 'geojson_port', 'geojson_cruise', 'geojson_air_routes', 'geojson_airport']);

        await removeOverLayer('geojson_airport');
        expect(fakeMap.removeLayer.mock.calls.map(([id]) => id)).toEqual(expect.arrayContaining(['geojson_airport', 'geojson_air_routes']));
        expect(fakeMap.removeSource.mock.calls.map(([id]) => id)).toEqual(expect.arrayContaining(['geojson_airport', 'geojson_air_routes']));
        await removeOverLayer('geojson_sea_route');
        await removeOverLayer('geojson_port');
        await removeOverLayer('geojson_cruise');
    });

    it('空港を表示中に背景地図を替えたら、空港の印を入れ直す', async () => {
        fakeMap.hasImage = vi.fn(() => true);
        await addOverLayer('geojson_airport');

        updateBaseMap(mapStyle.GSI_PALE_MAP);
        expect(fakeMap.hasImage).toHaveBeenCalledWith('airport_marker');
        await removeOverLayer('geojson_airport');
    });

    it('最前面の印が付いた背景地図のレイヤー（白地図の国名）は、航路より上に置く', async () => {
        const label = { id: 'country_label', metadata: { 'searoute:front': true } };
        const route = { id: 'geojson_sea_route-solidline' };
        fakeMap = createFakeMap({ layers: [{ id: 'water' }, label, route] });
        setMap(fakeMap);
        await addOverLayer('geojson_sea_route');
        expect(fakeMap.moveLayer.mock.calls.map(([id]) => id)).toEqual(['geojson_sea_route-solidline', 'country_label']);

        updateBaseMap(mapStyle.BLANK_MAP);
        const { transformStyle } = fakeMap.setStyle.mock.calls[0][1];
        const next = transformStyle({ layers: [{ id: 'old' }, route], sources: {} }, { layers: [{ id: 'water' }, label], sources: {} });
        expect(next.layers.map(({ id }) => id)).toEqual(['water', 'geojson_sea_route-solidline', 'country_label']);
        await removeOverLayer('geojson_sea_route');
    });
});
