import { describe, expect, it, vi } from 'vitest';
import { createMapViewModel } from '../../../src/application/viewModels/mapViewModel';
import { mapStyle } from '../../../src/config/mapStyles';

describe('mapViewModel', () => {
    it('initialize は現在のベースマップを適用する', () => {
        const updateBaseMap = vi.fn();
        const viewModel = createMapViewModel({
            getCookieImpl: vi.fn((name) => (name === 'currentMap' ? String(mapStyle.GSI_STD_MAP) : null)),
            updateBaseMap,
        });

        viewModel.initialize();

        expect(updateBaseMap).toHaveBeenCalledWith(mapStyle.GSI_STD_MAP);
        expect(viewModel.getState().status).toBe('ready');
    });

    it('Cookieから初期ベースマップとレイヤーを復元する', () => {
        const getCookieImpl = vi.fn((name) => {
            if (name === 'currentMap') return String(mapStyle.GSI_STD_MAP);
            if (name === 'currentLayer') return 'geojson_sea_route,tile_openseamap';
            return null;
        });

        const viewModel = createMapViewModel({ getCookieImpl });

        expect(viewModel.getState().baseMap).toBe(mapStyle.GSI_STD_MAP);
        expect(viewModel.getState().enabledLayers).toEqual(['geojson_sea_route', 'tile_openseamap']);
    });

    it('changeBaseMapは同じ値なら更新しない', () => {
        const updateBaseMap = vi.fn();
        const viewModel = createMapViewModel({
            getCookieImpl: () => String(mapStyle.EMPTY_MAP),
            updateBaseMap,
        });

        viewModel.changeBaseMap(mapStyle.EMPTY_MAP);

        expect(updateBaseMap).not.toHaveBeenCalled();
    });

    it('setLayerEnabledは追加と削除を実行して状態を更新する', async () => {
        const addOverLayer = vi.fn().mockResolvedValue(undefined);
        const removeOverLayer = vi.fn().mockResolvedValue(undefined);
        const viewModel = createMapViewModel({
            getCookieImpl: vi.fn((name) => (name === 'currentLayer' ? 'geojson_sea_route' : null)),
            addOverLayer,
            removeOverLayer,
        });

        await viewModel.setLayerEnabled('tile_openseamap', true);
        await viewModel.setLayerEnabled('geojson_sea_route', false);

        expect(addOverLayer).toHaveBeenCalledWith('tile_openseamap');
        expect(removeOverLayer).toHaveBeenCalledWith('geojson_sea_route');
        expect(viewModel.getState().enabledLayers).toEqual(['tile_openseamap']);
    });

    it('追加の完了前にオフにしても、最終的にレイヤーが外れる', async () => {
        let finishAdd: () => void = () => {};
        const addOverLayer = vi.fn(() => new Promise<void>((resolve) => { finishAdd = resolve; }));
        const removeOverLayer = vi.fn(async () => {});
        const viewModel = createMapViewModel({
            getCookieImpl: (name) => (name === 'currentLayer' ? 'geojson_sea_route' : null),
            addOverLayer,
            removeOverLayer,
        });

        const on = viewModel.setLayerEnabled('tile_openseamap', true);
        const off = viewModel.setLayerEnabled('tile_openseamap', false);
        await vi.waitFor(() => expect(addOverLayer).toHaveBeenCalled());
        finishAdd();
        await Promise.all([on, off]);

        expect(removeOverLayer).toHaveBeenCalledWith('tile_openseamap');
        expect(viewModel.getState().enabledLayers).toEqual(['geojson_sea_route']);
    });

    it('オン・オフ・オンと連打したら、最終的にオンで終わる', async () => {
        const addOverLayer = vi.fn(() => new Promise<void>((resolve) => setTimeout(resolve, 5)));
        const removeOverLayer = vi.fn(async () => {});
        const viewModel = createMapViewModel({ getCookieImpl: () => null, addOverLayer, removeOverLayer });

        await Promise.all([
            viewModel.setLayerEnabled('tile_openseamap', true),
            viewModel.setLayerEnabled('tile_openseamap', false),
            viewModel.setLayerEnabled('tile_openseamap', true),
        ]);

        expect(viewModel.getState().enabledLayers).toContain('tile_openseamap');
        expect(addOverLayer.mock.calls.length - removeOverLayer.mock.calls.length).toBe(1);
    });
});