import { describe, expect, it, vi } from 'vitest';
import { addAirportLayer } from '../../../src/adapters/map/airportLayerAdapter';
import { setMap } from '../../../src/adapters/map/mapRegistry';

describe('addAirportLayer', () => {
    it('空港を読んでいる間に背景地図を替えたら、スタイルの読み込みを待ってから追加する', async () => {
        let style: object | undefined = {};
        let onStyleLoad: (() => void) | undefined;
        const failWhileLoading = () => {
            if (!style) throw new Error('Style is not done loading');
        };
        const fakeMap = {
            getStyle: () => style,
            once: (event: string, callback: () => void) => { if (event === 'style.load') onStyleLoad = callback; },
            getSource: vi.fn(() => { failWhileLoading(); return undefined; }),
            hasImage: () => true,
            addSource: vi.fn(failWhileLoading),
            addLayer: vi.fn(failWhileLoading),
        };
        setMap(fakeMap as never);
        const repository = { getAirports: async () => { style = undefined; return new Map(); }, getRoutes: vi.fn(), getUpdated: vi.fn() };

        const adding = addAirportLayer(repository);
        await vi.waitFor(() => expect(onStyleLoad).toBeDefined());
        expect(fakeMap.addSource).not.toHaveBeenCalled();

        style = {};
        onStyleLoad!();
        expect(await adding).toBe(true);
        expect(fakeMap.addSource).toHaveBeenCalledWith('geojson_airport', expect.anything());
    });
});
