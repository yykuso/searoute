import { describe, expect, it, vi } from 'vitest';
import { createLayerSelectionStore } from '../../../src/presentation/map/LayerControl';

describe('createLayerSelectionStore', () => {
    it('はじめは何も有効化されていない', () => {
        expect(createLayerSelectionStore().getSnapshot()).toBeNull();
    });

    it('有効化を通知し、直近に有効化されたレイヤーを返す', () => {
        const store = createLayerSelectionStore();
        const listener = vi.fn();
        store.subscribe(listener);

        store.markEnabled('geojson_sea_route');

        expect(listener).toHaveBeenCalledTimes(1);
        expect(store.getSnapshot()?.layerId).toBe('geojson_sea_route');
    });

    it('同じレイヤーをもう一度有効化しても通知する（手で外したあとの再有効化）', () => {
        const store = createLayerSelectionStore();
        const listener = vi.fn();
        store.subscribe(listener);

        store.markEnabled('geojson_sea_route');
        const first = store.getSnapshot();
        store.markEnabled('geojson_sea_route');

        expect(listener).toHaveBeenCalledTimes(2);
        expect(store.getSnapshot()).not.toBe(first);
    });

    it('空のレイヤー ID は無視する', () => {
        const store = createLayerSelectionStore();
        const listener = vi.fn();
        store.subscribe(listener);

        store.markEnabled('');

        expect(listener).not.toHaveBeenCalled();
    });
});
