import type { CruiseDetailsRepository } from '../../application/ports';
import { ROUTE_DATA_BASE_URL } from '../../config/routeData';
import type { CruiseDetails } from '../../domain/seaRoute';
import type { FetchLike } from '../http/fetchWithRetry';

/** 観光周遊船の詳細 JSON（details/seaRoute_cruise/<cruiseId>.json）。読めなかったものは残さず、次に選んだとき読み直す */
export function createCruiseDetailsRepository({
    fetchImpl = globalThis.fetch,
    baseUrl = `${ROUTE_DATA_BASE_URL}/details/seaRoute_cruise`,
}: { fetchImpl?: FetchLike; baseUrl?: string } = {}): CruiseDetailsRepository {
    const cache = new Map<string, CruiseDetails>();

    return {
        async loadCruise(cruiseId) {
            const cached = cache.get(cruiseId);
            if (cached) return cached;
            try {
                const response = await fetchImpl(`${baseUrl}/${encodeURIComponent(cruiseId)}.json`);
                if (!response.ok) return null;
                const details = await response.json() as CruiseDetails;
                cache.set(cruiseId, details);
                return details;
            } catch (error) {
                console.warn(`Error loading cruise details for ${cruiseId}`, error);
                return null;
            }
        },
    };
}
