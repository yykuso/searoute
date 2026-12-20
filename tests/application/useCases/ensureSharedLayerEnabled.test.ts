import { describe, expect, it, vi } from 'vitest';
import { ensureSharedLayerEnabled } from '../../../src/application/useCases/shareUseCases';
import { createMapViewModel } from '../../../src/application/viewModels/mapViewModel';

const SEARCH = '?share=route&routeId=1&sourceId=geojson_international_sea_route';

describe('ensureSharedLayerEnabled', () => {
    it('共有された航路のレイヤーを有効にする', async () => {
        const enableLayer = vi.fn(async () => {});
        await ensureSharedLayerEnabled({ navigation: { getSearch: () => SEARCH }, enableLayer });
        expect(enableLayer).toHaveBeenCalledWith('geojson_international_sea_route');
    });

    it('共有コンテキストが無い・種別が不明なら何もしない', async () => {
        const enableLayer = vi.fn(async () => {});
        for (const search of ['', '?share=unknown']) {
            await ensureSharedLayerEnabled({ navigation: { getSearch: () => search }, enableLayer });
        }
        expect(enableLayer).not.toHaveBeenCalled();
    });

    it('共有URLで表示したレイヤーを、あとから手で外せる', async () => {
        const onMap = new Set<string>();
        const viewModel = createMapViewModel({
            addOverLayer: async (id) => { onMap.add(id); },
            removeOverLayer: async (id) => { onMap.delete(id); },
            isLayerActive: (id) => onMap.has(id),
        });
        await ensureSharedLayerEnabled({
            navigation: { getSearch: () => SEARCH },
            enableLayer: (id) => viewModel.setLayerEnabled(id, true),
        });
        expect([...onMap]).toEqual(['geojson_international_sea_route']);
        expect(viewModel.getState().enabledLayers).toContain('geojson_international_sea_route');

        await viewModel.setLayerEnabled('geojson_international_sea_route', false);
        expect([...onMap]).toEqual([]);
    });
});
