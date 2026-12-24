import { describe, expect, it, vi } from 'vitest';
import { createAirRouteRepository } from '../../../src/adapters/data/airRouteRepository';

const properties = { id: 'RJTT', iata: 'HND', icao: 'RJTT', name: 'Haneda', nameJa: '東京国際空港', country: 'JP', routeCount: 3 };
const files: Record<string, unknown> = {
    'https://x/airports.geojson': { type: 'FeatureCollection', features: [{ type: 'Feature', properties, geometry: { type: 'Point', coordinates: [139.8, 35.5] } }] },
    'https://x/routes.geojson': { type: 'FeatureCollection', features: [{ type: 'Feature', properties: { from: 'A', to: 'B', airlines: [], source: 'vrs' }, geometry: { type: 'LineString', coordinates: [] } }] },
    'https://x/meta.json': { updated: '2026-12-24' },
};

describe('createAirRouteRepository', () => {
    it('空港を ID で引ける形にし、同じファイルは 1 回だけ読む', async () => {
        const load = vi.fn(async (url: string) => files[url]);
        const repository = createAirRouteRepository({ load: load as never, baseUrl: 'https://x' });
        const [airports] = await Promise.all([repository.getAirports(), repository.getAirports()]);
        expect(airports.get('RJTT')).toEqual({ ...properties, coordinates: [139.8, 35.5] });
        expect(await repository.getRoutes()).toEqual([{ from: 'A', to: 'B', airlines: [], source: 'vrs' }]);
        expect(await repository.getUpdated()).toBe('2026-12-24');
        expect(load).toHaveBeenCalledTimes(3);
    });

    it('失敗は覚えず、次に読み直す。更新日は読めなければ null', async () => {
        const load = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce(files['https://x/routes.geojson']).mockRejectedValue(new Error('x'));
        const repository = createAirRouteRepository({ load, baseUrl: 'https://x' });
        await expect(repository.getRoutes()).rejects.toThrow();
        expect(await repository.getRoutes()).toHaveLength(1);
        expect(await repository.getUpdated()).toBeNull();
    });
});
