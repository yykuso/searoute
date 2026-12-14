import type { CruiseDetailsRepository } from '../../application/ports';
import { ROUTE_DATA_BASE_URL } from '../../config/routeData';
import type { CruiseDetails } from '../../domain/seaRoute';
import { loadData } from './dataLoader';

/** 観光周遊船の詳細（details/seaRoute_cruise/<cruiseId>.json）。一度読んだものは使い回す */
export function createCruiseDetailsRepository(baseUrl = `${ROUTE_DATA_BASE_URL}/details/seaRoute_cruise`): CruiseDetailsRepository {
    const cache = new Map<string, Promise<CruiseDetails>>();
    return {
        loadCruiseDetails(cruiseId: string) {
            if (!/^CR[A-Z0-9]+$/.test(cruiseId)) return Promise.resolve({});
            let pending = cache.get(cruiseId);
            if (!pending) {
                pending = loadData<CruiseDetails>(`${baseUrl}/${cruiseId}.json`);
                pending.catch(() => cache.delete(cruiseId));
                cache.set(cruiseId, pending);
            }
            return pending;
        },
    };
}
