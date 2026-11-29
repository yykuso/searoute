import { describe, expect, it, vi } from 'vitest';
import { createRequestThrottle, forwardGeocode, reverseGeocode } from '../../../src/adapters/geocoding/nominatimGeocodingAdapter';

const noThrottle = <T>(task: () => Promise<T>) => task();

function jsonResponse(body) {
    return { json: () => Promise.resolve(body) };
}

describe('nominatimGeocodingAdapter', () => {
    describe('forwardGeocode', () => {
        it('GeoJSON Feature配列からPoint候補を生成する', async () => {
            const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({
                features: [
                    {
                        bbox: [130, 30, 132, 32],
                        properties: { display_name: 'テスト港' },
                    },
                ],
            }));

            const result = await forwardGeocode('テスト港', { fetchImpl, throttle: noThrottle });

            expect(fetchImpl).toHaveBeenCalledWith(expect.stringContaining(`q=${encodeURIComponent('テスト港')}&`));
            expect(result.features).toHaveLength(1);
            expect(result.features[0]).toMatchObject({
                type: 'Feature',
                place_name: 'テスト港',
                text: 'テスト港',
                place_type: ['place'],
                center: [131, 31],
            });
        });

        it('取得に失敗した場合は空のfeatures配列を返す', async () => {
            const fetchImpl = vi.fn().mockRejectedValue(new Error('network error'));

            const result = await forwardGeocode('テスト港', { fetchImpl, throttle: noThrottle });

            expect(result).toEqual({ features: [] });
        });
    });

    describe('reverseGeocode', () => {
        it('display_nameをカンマ区切りで反転整形して返す', async () => {
            const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({
                display_name: '日本, 東京都, 千代田区',
            }));

            const addr = await reverseGeocode(35.0, 139.0, { fetchImpl, throttle: noThrottle });

            expect(fetchImpl).toHaveBeenCalledWith(expect.stringContaining('lat=35'));
            expect(addr).toBe('千代田区 東京都 日本');
        });

        it('display_nameが無い場合は「住所情報なし」を返す', async () => {
            const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({}));

            const addr = await reverseGeocode(35.0, 139.0, { fetchImpl, throttle: noThrottle });

            expect(addr).toBe('住所情報なし');
        });

        it('取得に失敗した場合は「住所取得失敗」を返す', async () => {
            const fetchImpl = vi.fn().mockRejectedValue(new Error('network error'));

            const addr = await reverseGeocode(35.0, 139.0, { fetchImpl, throttle: noThrottle });

            expect(addr).toBe('住所取得失敗');
        });
    });

    describe('forwardGeocode の検索語', () => {
        it('& や # を含む検索語を URL エンコードする', async () => {
            const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ features: [] }));

            await forwardGeocode('A&B #1', { fetchImpl, throttle: noThrottle });

            expect(fetchImpl).toHaveBeenCalledWith(expect.stringContaining('q=A%26B%20%231&'));
        });
    });

    describe('createRequestThrottle', () => {
        it('連続したリクエストの間を指定の間隔以上あける', async () => {
            vi.useFakeTimers();
            try {
                const throttle = createRequestThrottle(1000);
                const startedAt: number[] = [];
                const task = async () => { startedAt.push(Date.now()); };

                const all = Promise.all([throttle(task), throttle(task), throttle(task)]);
                await vi.runAllTimersAsync();
                await all;

                expect(startedAt).toHaveLength(3);
                expect(startedAt[1] - startedAt[0]).toBeGreaterThanOrEqual(1000);
                expect(startedAt[2] - startedAt[1]).toBeGreaterThanOrEqual(1000);
            } finally {
                vi.useRealTimers();
            }
        });

        it('前のリクエストが失敗しても次のリクエストを実行する', async () => {
            vi.useFakeTimers();
            try {
                const throttle = createRequestThrottle(1000);
                const failed = throttle(async () => { throw new Error('x'); }).catch((e: Error) => e.message);
                const next = throttle(async () => 'ok');
                await vi.runAllTimersAsync();

                expect(await failed).toBe('x');
                expect(await next).toBe('ok');
            } finally {
                vi.useRealTimers();
            }
        });
    });
});
