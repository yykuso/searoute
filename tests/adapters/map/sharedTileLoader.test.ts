import { describe, expect, it, vi } from 'vitest';
import { shareTileRequests } from '../../../src/adapters/map/sharedTileLoader';

const tile = (url: string) => ({ url, type: 'arrayBuffer' });

/** 呼ばれるたびに、テストから結果を返せる読み込み処理 */
function createLoad() {
    const calls: Array<{ signal: AbortSignal; resolve: (data: Uint8Array | null) => void; reject: (error: Error) => void }> = [];
    const load = vi.fn((_params: { url: string; type?: string }, controller: AbortController) => new Promise<{ data: Uint8Array | null }>((resolve, reject) => {
        calls.push({ signal: controller.signal, resolve: (data) => resolve({ data }), reject });
    }));
    return { load, calls };
}

describe('shareTileRequests', () => {
    it('同じタイルは取得中も取得後も 1 回だけ取り、データは毎回別のコピーを返す（worker へ渡すと元が空になるため）', async () => {
        const { load, calls } = createLoad();
        const shared = shareTileRequests(load);
        const first = shared(tile('a'), new AbortController());
        const second = shared(tile('a'), new AbortController());
        calls[0].resolve(new Uint8Array([1, 2]));
        const results = [await first, await second, await shared(tile('a'), new AbortController())];

        expect(load).toHaveBeenCalledTimes(1);
        expect(results.map(({ data }) => [...data as Uint8Array])).toEqual([[1, 2], [1, 2], [1, 2]]);
        expect(new Set(results.map(({ data }) => (data as Uint8Array).buffer)).size).toBe(3);
    });

    it('片方が中止しても、もう片方の取得は続ける', async () => {
        const { load, calls } = createLoad();
        const shared = shareTileRequests(load);
        const cancelled = new AbortController();
        const first = shared(tile('a'), cancelled);
        const second = shared(tile('a'), new AbortController());
        cancelled.abort();

        await expect(first).rejects.toMatchObject({ name: 'AbortError' });
        expect(calls[0].signal.aborted).toBe(false);
        calls[0].resolve(new Uint8Array([1]));
        await expect(second).resolves.toMatchObject({ data: new Uint8Array([1]) });
    });

    it('全員が中止したら通信を止め、次は取り直す', async () => {
        const { load, calls } = createLoad();
        const shared = shareTileRequests(load);
        const controller = new AbortController();
        const first = shared(tile('a'), controller);
        controller.abort();

        await expect(first).rejects.toMatchObject({ name: 'AbortError' });
        expect(calls[0].signal.aborted).toBe(true);
        const second = shared(tile('a'), new AbortController());
        calls[0].reject(new Error('aborted'));
        calls[1].resolve(new Uint8Array([2]));
        await expect(second).resolves.toMatchObject({ data: new Uint8Array([2]) });
        await shared(tile('a'), new AbortController());
        expect(load).toHaveBeenCalledTimes(2);
    });

    it('失敗は残さず、次は取り直す', async () => {
        const { load, calls } = createLoad();
        const shared = shareTileRequests(load);
        const first = shared(tile('a'), new AbortController());
        calls[0].reject(new Error('offline'));
        await expect(first).rejects.toThrow('offline');

        const second = shared(tile('a'), new AbortController());
        calls[1].resolve(null);
        await expect(second).resolves.toEqual({ data: null });
    });

    it('残すのは最近使ったタイルだけ', async () => {
        const load = vi.fn(async () => ({ data: new Uint8Array([1]) }));
        const shared = shareTileRequests(load, { maxTiles: 2 });
        for (const url of ['a', 'b', 'a', 'c', 'a']) await shared(tile(url), new AbortController());
        expect(load).toHaveBeenCalledTimes(3);
        await shared(tile('b'), new AbortController());
        expect(load).toHaveBeenCalledTimes(4);
    });

    it('タイル以外（TileJSON）はそのまま渡す', async () => {
        const load = vi.fn(async () => ({ data: { tiles: [] } }));
        const shared = shareTileRequests(load);
        await shared({ url: 'a', type: 'json' }, new AbortController());
        await shared({ url: 'a', type: 'json' }, new AbortController());
        expect(load).toHaveBeenCalledTimes(2);
    });
});
