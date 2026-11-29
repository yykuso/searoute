/**
 * Nominatim API を利用した地名検索・逆ジオコーディングのAdapter
 */
import type { GeocoderFeature, GeocodingService } from '../../application/ports';
import type { FetchLike } from '../http/fetchWithRetry';

/** Nominatim へのリクエストを順番に、間隔をあけて実行する関数 */
export type RequestThrottle = <T>(task: () => Promise<T>) => Promise<T>;

export interface GeocodingOptions {
    fetchImpl?: FetchLike;
    throttle?: RequestThrottle;
}

/**
 * リクエストを1本ずつ、開始の間隔を intervalMs 以上あけて実行する
 * （Nominatim の利用規約: 最大 1 リクエスト/秒）
 */
export function createRequestThrottle(intervalMs: number): RequestThrottle {
    let queue: Promise<unknown> = Promise.resolve();
    let lastStartedAt = -Infinity;

    return <T>(task: () => Promise<T>): Promise<T> => {
        const run = queue.catch(() => {}).then(async () => {
            const wait = lastStartedAt + intervalMs - Date.now();
            if (wait > 0) {
                await new Promise((resolve) => setTimeout(resolve, wait));
            }
            lastStartedAt = Date.now();
            return task();
        });
        queue = run;
        return run;
    };
}

// 検索と逆ジオコーディングで共有する（どちらも同じ Nominatim の上限にかかる）
const nominatimThrottle = createRequestThrottle(1000);

interface NominatimFeature {
    bbox: [number, number, number, number];
    properties: { display_name: string; [key: string]: unknown };
}

/**
 * 地名からGeoJSON Feature候補を検索する（MapLibre Geocoder向け）
 */
export async function forwardGeocode(
    query: string,
    { fetchImpl = globalThis.fetch, throttle = nominatimThrottle }: GeocodingOptions = {},
): Promise<{ features: GeocoderFeature[] }> {
    const features: GeocoderFeature[] = [];
    try {
        const request = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=geojson&polygon_geojson=1&addressdetails=1`;
        const response = await throttle(() => fetchImpl(request));
        const geojson = await response.json() as { features: NominatimFeature[] };
        for (const feature of geojson.features) {
            const center: [number, number] = [
                feature.bbox[0] + (feature.bbox[2] - feature.bbox[0]) / 2,
                feature.bbox[1] + (feature.bbox[3] - feature.bbox[1]) / 2
            ];
            features.push({
                type: 'Feature',
                geometry: {
                    type: 'Point',
                    coordinates: center
                },
                place_name: feature.properties.display_name,
                properties: feature.properties,
                text: feature.properties.display_name,
                place_type: ['place'],
                center
            });
        }
    } catch (e) {
        console.log(`[Error] Failed to forwardGeocode with error: ${e}`);
    }

    return { features };
}

/**
 * 座標から住所文字列を取得する（取得失敗時は固定メッセージ）
 */
export async function reverseGeocode(
    lat: number | string,
    lng: number | string,
    { fetchImpl = globalThis.fetch, throttle = nominatimThrottle }: GeocodingOptions = {},
): Promise<string> {
    try {
        const response = await throttle(() => fetchImpl(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&accept-language=ja`));
        const data = await response.json() as { display_name?: string };
        let addr = data.display_name || '住所情報なし';
        if (addr && addr !== '住所情報なし') {
            addr = addr.split(',').map(s => s.trim()).reverse().join(' ');
        }
        return addr;
    } catch {
        return '住所取得失敗';
    }
}

export const nominatimGeocoding: GeocodingService = {
    forwardGeocode: (query) => forwardGeocode(query),
    reverseGeocode: (lat, lng) => reverseGeocode(lat, lng),
};
