// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mountEmbeddedMap } from '../../src/entrypoints/embeddedMap';

const renderEmbeddedRouteMap = vi.hoisted(() => vi.fn(async () => {}));
vi.mock('../../src/adapters/map/embeddedRouteMap', () => ({ renderEmbeddedRouteMap }));

const options = { bounds: [1, 2, 3, 4] as [number, number, number, number], singlePointZoom: 10, routes: [], lineWidth: 4, ports: [] };

afterEach(() => { vi.restoreAllMocks(); renderEmbeddedRouteMap.mockReset(); });

describe('mountEmbeddedMap', () => {
    it('読めた中身で地図を描く。要素がない・中身が読めないときは何もしない', async () => {
        const element = document.createElement('div');
        await mountEmbeddedMap(null, () => options);
        await mountEmbeddedMap(element, () => null);
        expect(renderEmbeddedRouteMap).not.toHaveBeenCalled();

        await mountEmbeddedMap(element, () => options);
        expect(renderEmbeddedRouteMap).toHaveBeenCalledWith(element, options);
        expect(element.hidden).toBe(false);
    });

    it('描画に失敗したら地図枠を隠して警告する', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        renderEmbeddedRouteMap.mockRejectedValueOnce(new Error('no webgl'));
        const element = document.createElement('div');
        await mountEmbeddedMap(element, () => options);
        expect(element.hidden).toBe(true);
        expect(warn).toHaveBeenCalled();
    });
});
