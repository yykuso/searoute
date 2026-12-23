import { describe, expect, it, vi } from 'vitest';
import { createCruiseDetailsRepository } from '../../../src/adapters/data/cruiseDetailsRepository';

const json = (body: unknown, ok = true) => ({ ok, json: async () => body }) as Response;

describe('cruiseDetailsRepository', () => {
    it('詳細 JSON を読み、2 回目は読み直さない', async () => {
        const fetchImpl = vi.fn(async () => json({ cruiseName: '松島湾遊覧船' }));
        const repository = createCruiseDetailsRepository({ fetchImpl, baseUrl: '/details/seaRoute_cruise' });
        expect(await repository.loadCruise('CRJP04001')).toEqual({ cruiseName: '松島湾遊覧船' });
        await repository.loadCruise('CRJP04001');
        expect(fetchImpl.mock.calls).toEqual([['/details/seaRoute_cruise/CRJP04001.json']]);
    });

    it('読めなければ null。失敗は残さず、次は読み直す', async () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        const fetchImpl = vi.fn()
            .mockResolvedValueOnce(json(null, false))
            .mockRejectedValueOnce(new Error('offline'))
            .mockResolvedValueOnce(json({ cruiseName: 'a' }));
        const repository = createCruiseDetailsRepository({ fetchImpl });
        expect(await repository.loadCruise('1')).toBeNull();
        expect(await repository.loadCruise('1')).toBeNull();
        expect(await repository.loadCruise('1')).toEqual({ cruiseName: 'a' });
    });
});
