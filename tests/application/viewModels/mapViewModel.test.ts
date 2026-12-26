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

    it('Cookie の前のレイヤー名を読み替え、重複はまとめる', () => {
        const viewModel = createMapViewModel({
            getCookieImpl: (name) => (name === 'currentLayer' ? 'geojson_KR_sea_route,geojson_overseas_sea_route,geojson_port' : null),
        });
        expect(viewModel.getState().enabledLayers).toEqual(['geojson_overseas_sea_route', 'geojson_port']);
    });

    it('地図の読み込み後、前のレイヤー名の Cookie を新しい名前で保存し直す', async () => {
        const setCookieImpl = vi.fn();
        const addOverLayer = vi.fn().mockResolvedValue(undefined);
        const viewModel = createMapViewModel({
            getCookieImpl: (name) => (name === 'currentLayer' ? 'geojson_KR_sea_route' : null), setCookieImpl, addOverLayer,
        });
        await viewModel.showInitialLayers();
        expect(addOverLayer.mock.calls).toEqual([['geojson_overseas_sea_route']]);
        expect(setCookieImpl).toHaveBeenCalledWith('currentLayer', 'geojson_overseas_sea_route', expect.any(Number));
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

    it('保存された設定がなければ国内航路と港を表示し、あれば保存された内容を優先する', () => {
        expect(createMapViewModel().getState().enabledLayers).toEqual(['geojson_sea_route', 'geojson_port']);

        const saved = createMapViewModel({ getCookieImpl: (name) => (name === 'currentLayer' ? 'geojson_sea_route' : null) });
        expect(saved.getState().enabledLayers).toEqual(['geojson_sea_route']);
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

    it('追加が終わる前でも、選んだ時点で状態に反映する', () => {
        const viewModel = createMapViewModel({ addOverLayer: () => new Promise(() => {}) });
        const listener = vi.fn();
        viewModel.subscribe(listener);
        void viewModel.setLayerEnabled('tile_openseamap', true);
        expect(listener.mock.lastCall?.[0].enabledLayers).toContain('tile_openseamap');
    });

    it('地図に追加済みのレイヤーは追加し直さない', async () => {
        const addOverLayer = vi.fn(async () => {});
        const viewModel = createMapViewModel({ addOverLayer, isLayerActive: () => true });
        await viewModel.setLayerEnabled('geojson_sea_route', true);
        expect(addOverLayer).not.toHaveBeenCalled();
    });

    it('showInitialLayers は保存されたレイヤーだけを追加し、知らないものは捨てる。地図が未選択なら先頭を選ぶ', async () => {
        const addOverLayer = vi.fn(async () => {});
        const updateBaseMap = vi.fn();
        const viewModel = createMapViewModel({
            getCookieImpl: (name) => (name === 'currentLayer' ? 'geojson_sea_route,geojson_old,tile_openseamap' : null),
            addOverLayer,
            updateBaseMap,
        });

        await viewModel.showInitialLayers();

        expect(addOverLayer.mock.calls).toEqual([['tile_openseamap'], ['geojson_sea_route']]);
        expect(updateBaseMap).toHaveBeenCalledWith(mapStyle.OSM_CUSTOM_MAP);
        expect(viewModel.getState()).toMatchObject({ baseMap: mapStyle.OSM_CUSTOM_MAP, enabledLayers: ['tile_openseamap', 'geojson_sea_route'] });
    });
});

describe('mapViewModel の保存', () => {
    const DAY = 24 * 60 * 60 * 1000;

    /** 期限つきの Cookie。clock.now を進めると期限切れになる */
    function createCookies(initial: Record<string, string> = {}) {
        const clock = { now: 0 };
        const store = new Map(Object.entries(initial).map(([name, value]) => [name, { value, until: 30 * DAY }]));
        const get = (name: string) => {
            const entry = store.get(name);
            return entry && entry.until > clock.now ? entry.value : null;
        };
        const set = (name: string, value: unknown, days: number) => { store.set(name, { value: String(value), until: clock.now + days * DAY }); };
        const open = async () => {
            const viewModel = createMapViewModel({ getCookieImpl: get, setCookieImpl: set });
            viewModel.initialize();
            await viewModel.showInitialLayers();
            return viewModel;
        };
        return { clock, get, open };
    }

    it('地図の種類と重ねて表示は、最後に開いてから 7 日で既定に戻す。航路・港は残す', async () => {
        const { clock, open } = createCookies();
        const first = await open();
        first.changeBaseMap(mapStyle.GSI_STD_MAP);
        await first.setLayerEnabled('tile_openseamap', true);
        await first.setLayerEnabled('geojson_port', true);

        clock.now = 6 * DAY;
        const second = (await open()).getState();
        expect(second.baseMap).toBe(mapStyle.GSI_STD_MAP);
        expect([...second.enabledLayers].sort()).toEqual(['geojson_port', 'geojson_sea_route', 'tile_openseamap']);

        // 6 日目に開いたので 13 日目まで延びている
        clock.now = 12 * DAY;
        expect((await open()).getState().baseMap).toBe(mapStyle.GSI_STD_MAP);

        clock.now = 20 * DAY;
        const third = (await open()).getState();
        expect(third.baseMap).toBe(mapStyle.OSM_CUSTOM_MAP);
        expect([...third.enabledLayers].sort()).toEqual(['geojson_port', 'geojson_sea_route']);

        clock.now = 49 * DAY;
        expect((await open()).getState().enabledLayers).toContain('geojson_port');
    });

    it('以前の Cookie は引き継ぎ、最初に開いてから 7 日で地図の設定だけを戻す', async () => {
        const { clock, get, open } = createCookies({
            currentMap: String(mapStyle.GSI_STD_MAP),
            currentLayer: 'geojson_port,tile_openseamap',
        });
        const first = (await open()).getState();
        expect(first.baseMap).toBe(mapStyle.GSI_STD_MAP);
        expect([...first.enabledLayers].sort()).toEqual(['geojson_port', 'tile_openseamap']);
        expect(get('currentMap')).toBeNull();
        expect(get('currentLayer')).toBe('geojson_port');

        clock.now = 8 * DAY;
        expect((await open()).getState()).toMatchObject({ baseMap: mapStyle.OSM_CUSTOM_MAP, enabledLayers: ['geojson_port'] });
    });
});
