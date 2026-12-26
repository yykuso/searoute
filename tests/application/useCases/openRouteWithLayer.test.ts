import { describe, expect, it } from 'vitest';
import { createOpenRouteWithLayer } from '../../../src/application/useCases/openRouteWithLayer';

describe('createOpenRouteWithLayer', () => {
    it('レイヤーの表示が終わってから航路を開く', async () => {
        const calls: string[] = [];
        const open = createOpenRouteWithLayer({
            enableLayer: async (sourceId) => { await Promise.resolve(); calls.push(`enable:${sourceId}`); },
            openRoute: async (routeId, sourceId) => { calls.push(`open:${routeId}:${sourceId}`); return true; },
        });

        await expect(open('KR0001', 'geojson_overseas_sea_route')).resolves.toBe(true);

        expect(calls).toEqual(['enable:geojson_overseas_sea_route', 'open:KR0001:geojson_overseas_sea_route']);
    });
});
