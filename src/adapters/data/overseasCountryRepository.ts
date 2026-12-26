import type { OverseasCountryRepository } from '../../application/ports';
import { ROUTE_DATA_BASE_URL } from '../../config/routeData';
import { normalizeOverseasCountries } from '../../domain/overseasCountry';
import type { FetchLike } from '../http/fetchWithRetry';

export function createOverseasCountryRepository({
    fetchImpl = (input, init) => globalThis.fetch(input, init),
    url = `${ROUTE_DATA_BASE_URL}/lightweight/overseasCountries.json`,
}: { fetchImpl?: FetchLike; url?: string } = {}): OverseasCountryRepository {
    return {
        async loadCountries() {
            const response = await fetchImpl(url);
            if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
            return normalizeOverseasCountries(await response.json());
        },
    };
}
