import { describe, expect, it, vi } from 'vitest';
import { createOpenRouteWithLayer } from '../../../src/application/useCases/openRouteWithLayer';

function createDeps(active: boolean) {
    const calls: string[] = [];
    return {
        calls,
        deps: {
            isLayerActive: vi.fn(() => active),
            enableLayer: vi.fn(async (sourceId: string) => { calls.push(`enable:${sourceId}`); }),
            onLayerEnabled: vi.fn((sourceId: string) => { calls.push(`notify:${sourceId}`); }),
            openRoute: vi.fn(async (routeId: string, sourceId: string) => { calls.push(`open:${routeId}:${sourceId}`); return true; }),
        },
    };
}

describe('createOpenRouteWithLayer', () => {
    it('非表示のレイヤーは有効にしてから航路を開く', async () => {
        const { deps, calls } = createDeps(false);

        await createOpenRouteWithLayer(deps)('KR0001', 'geojson_KR_sea_route');

        expect(calls).toEqual(['enable:geojson_KR_sea_route', 'notify:geojson_KR_sea_route', 'open:KR0001:geojson_KR_sea_route']);
    });

    it('表示中のレイヤーは有効化せずに航路を開く', async () => {
        const { deps, calls } = createDeps(true);

        await createOpenRouteWithLayer(deps)('10101', 'geojson_sea_route');

        expect(deps.enableLayer).not.toHaveBeenCalled();
        expect(calls).toEqual(['notify:geojson_sea_route', 'open:10101:geojson_sea_route']);
    });
});
