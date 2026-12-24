import type { FeatureCollection, LineString, Point } from 'geojson';
import type { AirRouteRepository } from '../../application/ports';
import { AIR_ROUTE_DATA_BASE_URL } from '../../config/airRouteData';
import type { Airport, AirportProperties, AirRoute } from '../../domain/airRoute';
import { loadData } from './dataLoader';

/** 空港・航空路線の GeoJSON。成功した結果だけを覚え、失敗したら次に読み直す */
export function createAirRouteRepository({
    load = loadData,
    baseUrl = AIR_ROUTE_DATA_BASE_URL,
}: { load?: typeof loadData; baseUrl?: string } = {}): AirRouteRepository {
    function once<T>(read: () => Promise<T>): () => Promise<T> {
        let pending: Promise<T> | null = null;
        return () => {
            pending ??= read().catch((error: unknown) => {
                pending = null;
                throw error;
            });
            return pending;
        };
    }

    const getMeta = once(() => load<{ updated?: string }>(`${baseUrl}/meta.json`));

    return {
        getAirports: once(async () => {
            const { features } = await load<FeatureCollection<Point, AirportProperties>>(`${baseUrl}/airports.geojson`);
            return new Map(features.map(({ properties, geometry }): [string, Airport] => (
                [properties.id, { ...properties, coordinates: [geometry.coordinates[0], geometry.coordinates[1]] }]
            )));
        }),
        getRoutes: once(async () => {
            const { features } = await load<FeatureCollection<LineString, AirRoute>>(`${baseUrl}/routes.geojson`);
            return features.map(({ properties }) => properties);
        }),
        async getUpdated() {
            try {
                return (await getMeta()).updated ?? null;
            } catch {
                return null;
            }
        },
    };
}

/** 地図とドロワーで同じデータを使い回す */
export const airRouteRepository = createAirRouteRepository();
