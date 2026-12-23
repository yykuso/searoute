/**
 * 同じ PMTiles のタイルを 1 回だけ取るための読み込み処理
 *
 * 航路・港などは表示の種類ごとに MapLibre のソースが分かれていて、同じタイルをそれぞれが読みに来る。
 * pmtiles ライブラリはタイルを残さず、Windows の Chrome ではブラウザのキャッシュも使わないので、ここでまとめる。
 */
interface TileParams {
    url: string;
    type?: string;
}

interface TileResult {
    data: unknown;
    [key: string]: unknown;
}

export type TileLoad = (params: TileParams, abortController: AbortController) => Promise<TileResult>;

interface SharedTile {
    result: Promise<TileResult>;
    controller: AbortController;
    /** 結果を待っている数。0 になったら通信を止める */
    waiting: number;
    settled: boolean;
}

/** MapLibre は受け取ったデータを worker へ移す（元は空になる）ので、毎回コピーを渡す */
function copyResult(result: TileResult): TileResult {
    const { data } = result;
    if (data instanceof Uint8Array) return { ...result, data: data.slice() };
    if (data instanceof ArrayBuffer) return { ...result, data: data.slice(0) };
    return result;
}

export function shareTileRequests(load: TileLoad, { maxTiles = 64 }: { maxTiles?: number } = {}): TileLoad {
    // 最近使ったものほど後ろに並べる
    const tiles = new Map<string, SharedTile>();

    function forget(url: string, tile: SharedTile): void {
        if (tiles.get(url) === tile) tiles.delete(url);
    }

    function start(params: TileParams): SharedTile {
        const controller = new AbortController();
        const tile: SharedTile = { result: load(params, controller), controller, waiting: 0, settled: false };
        tile.result.then(
            () => { tile.settled = true; },
            () => { tile.settled = true; forget(params.url, tile); },
        );
        return tile;
    }

    return (params, abortController) => {
        if (params.type === 'json') return load(params, abortController);

        const { url } = params;
        const { signal } = abortController;
        const tile = tiles.get(url) ?? start(params);
        tiles.delete(url);
        tiles.set(url, tile);
        for (const oldest of tiles.keys()) {
            if (tiles.size <= maxTiles) break;
            tiles.delete(oldest);
        }

        tile.waiting += 1;
        return new Promise<TileResult>((resolve, reject) => {
            const onAbort = () => {
                tile.waiting -= 1;
                if (tile.waiting === 0 && !tile.settled) {
                    forget(url, tile);
                    tile.controller.abort();
                }
                reject(new DOMException('Aborted', 'AbortError'));
            };
            const finish = (settle: () => void) => {
                if (signal.aborted) return;
                signal.removeEventListener('abort', onAbort);
                tile.waiting -= 1;
                settle();
            };
            if (signal.aborted) {
                onAbort();
                return;
            }
            signal.addEventListener('abort', onAbort, { once: true });
            tile.result.then(
                (result) => finish(() => resolve(copyResult(result))),
                (error) => finish(() => reject(error)),
            );
        });
    };
}
