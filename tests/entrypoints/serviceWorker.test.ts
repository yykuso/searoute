/**
 * public/service-worker.js を仮の Service Worker 環境（self / caches / fetch）で動かして、キャッシュの対象と上限を確かめる
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

const SOURCE = readFileSync(fileURLToPath(new URL('../../public/service-worker.js', import.meta.url)), 'utf8');
const ORIGIN = 'https://searoute.info';

type FakeRequest = { url: string; method: string; mode: string };
type FakeResponse = { ok: boolean; body: string; clone: () => FakeResponse };

function response(body: string, ok = true): FakeResponse {
    const res: FakeResponse = { ok, body, clone: () => res };
    return res;
}

function keyOf(input: string | FakeRequest): string {
    return typeof input === 'string' ? input : input.url;
}

/** Cache Storage の簡易版（挿入順を保つ） */
function createCaches() {
    const stores = new Map<string, Map<string, FakeResponse>>();
    const open = (name: string) => {
        if (!stores.has(name)) stores.set(name, new Map());
        const store = stores.get(name)!;
        return {
            put: async (key: string | FakeRequest, value: FakeResponse) => { store.set(keyOf(key), value); },
            delete: async (key: string | FakeRequest) => store.delete(keyOf(key)),
            keys: async () => [...store.keys()].map((url) => ({ url })),
            match: async (key: string | FakeRequest) => store.get(keyOf(key)),
            addAll: async (urls: string[]) => { urls.forEach((url) => store.set(new URL(url, `${ORIGIN}/`).href, response(url))); },
        };
    };
    return {
        stores,
        api: {
            open: async (name: string) => open(name),
            keys: async () => [...stores.keys()],
            delete: async (name: string) => stores.delete(name),
            match: async (key: string | FakeRequest) => {
                for (const store of stores.values()) {
                    const hit = store.get(keyOf(key));
                    if (hit) return hit;
                }
                return undefined;
            },
        },
    };
}

function loadServiceWorker({ online = true } = {}) {
    const listeners = new Map<string, (event: any) => void>();
    const caches = createCaches();
    const network = { online };
    const self = {
        location: { origin: ORIGIN },
        addEventListener: (type: string, listener: (event: any) => void) => listeners.set(type, listener),
        skipWaiting: async () => {},
        clients: { claim: async () => {} },
    };
    const fetch = async (request: FakeRequest) => {
        if (!network.online) throw new TypeError('offline');
        return response(`network:${request.url}`);
    };
    runInNewContext(SOURCE, { self, caches: caches.api, fetch, URL, Map, Promise, console });

    /** fetch イベントを送り、respondWith されたら応答を、されなければ null を返す（キャッシュ書き込みの完了まで待つ） */
    async function dispatchFetch(path: string, mode = 'no-cors', method = 'GET') {
        const request: FakeRequest = { url: new URL(path, ORIGIN).href, method, mode };
        let responded: Promise<FakeResponse | undefined> | null = null;
        const pending: Promise<unknown>[] = [];
        listeners.get('fetch')!({
            request,
            respondWith: (value: Promise<FakeResponse | undefined>) => { responded = value; },
            waitUntil: (value: Promise<unknown>) => { pending.push(value); },
        });
        const result = responded ? await responded : null;
        await Promise.all(pending);
        return result;
    }

    function cachedUrls(): string[] {
        return [...caches.stores.values()].flatMap((store) => [...store.keys()]);
    }

    async function dispatchInstall(): Promise<void> {
        const pending: Promise<unknown>[] = [];
        listeners.get('install')!({ waitUntil: (value: Promise<unknown>) => { pending.push(value); } });
        await Promise.all(pending);
    }

    return { dispatchFetch, dispatchInstall, cachedUrls, network };
}

describe('service-worker.js のキャッシュ', () => {
    it('install では画像を先読みしない', async () => {
        const sw = loadServiceWorker();
        await sw.dispatchInstall();
        expect(sw.cachedUrls()).toEqual([`${ORIGIN}/style/empty.json`]);
    });

    it('静的ファイル（assets・img・style・css・data・manifest）は保存する', async () => {
        const sw = loadServiceWorker();
        for (const path of ['/assets/main-AbCd1234.js', '/img/banner.png', '/style/sprite.json', '/css/common.css', '/data/portData.geojson', '/manifest.json']) {
            await sw.dispatchFetch(path);
        }
        expect(sw.cachedUrls()).toEqual(expect.arrayContaining([
            `${ORIGIN}/assets/main-AbCd1234.js`,
            `${ORIGIN}/img/banner.png`,
            `${ORIGIN}/style/sprite.json`,
            `${ORIGIN}/css/common.css`,
            `${ORIGIN}/data/portData.geojson`,
            `${ORIGIN}/manifest.json`,
        ]));
    });

    it('静的ファイル以外の同一オリジン（sitemap.xml など）と別オリジンは扱わない（respondWith しない）', async () => {
        const sw = loadServiceWorker();
        expect(await sw.dispatchFetch('/sitemap.xml')).toBeNull();
        expect(await sw.dispatchFetch('https://pmtiles.searoute.info/seaRoute.pmtiles')).toBeNull();
        expect(await sw.dispatchFetch('/assets/main-AbCd1234.js', 'no-cors', 'POST')).toBeNull();
        expect(sw.cachedUrls().filter((url) => url.endsWith('sitemap.xml') || url.includes('pmtiles'))).toEqual([]);
    });

    it('版番号付きの CSS（/css/common.css?v=...）はクエリを除いた URL で 1 件として保存する', async () => {
        const sw = loadServiceWorker();
        await sw.dispatchFetch('/css/common.css?v=aaaaaaaa');
        await sw.dispatchFetch('/css/common.css?v=bbbbbbbb');
        expect(sw.cachedUrls().filter((url) => url.includes('/css/'))).toEqual([`${ORIGIN}/css/common.css`]);
    });

    it('ページ（navigate）はクエリを除いた URL で 1 件として保存する', async () => {
        const sw = loadServiceWorker();
        await sw.dispatchFetch('/?share=route&routeId=1&sourceId=a', 'navigate');
        await sw.dispatchFetch('/?share=route&routeId=2&sourceId=a', 'navigate');
        await sw.dispatchFetch('/', 'navigate');
        expect(sw.cachedUrls().filter((url) => !url.includes('/img/') && !url.includes('/style/'))).toEqual([`${ORIGIN}/`]);
    });

    it('保存するページは直近の 10 件まで（古いものから消す。開き直したページは新しい扱い）', async () => {
        const sw = loadServiceWorker();
        await sw.dispatchFetch('/', 'navigate');
        for (let i = 1; i <= 10; i++) {
            await sw.dispatchFetch(`/route/${i}/`, 'navigate');
        }
        await sw.dispatchFetch('/', 'navigate');
        await sw.dispatchFetch('/route/11/', 'navigate');
        const pages = sw.cachedUrls().filter((url) => url === `${ORIGIN}/` || url.includes('/route/'));
        expect(pages).toHaveLength(10);
        expect(pages).toContain(`${ORIGIN}/`);
        expect(pages).not.toContain(`${ORIGIN}/route/1/`);
        expect(pages).not.toContain(`${ORIGIN}/route/2/`);
        expect(pages).toContain(`${ORIGIN}/route/11/`);
    });

    it('オフラインのときは保存済みのページをクエリ違いでも返す', async () => {
        const sw = loadServiceWorker();
        await sw.dispatchFetch('/', 'navigate');
        sw.network.online = false;
        const result = await sw.dispatchFetch('/?share=route&routeId=1&sourceId=a', 'navigate');
        expect(result?.body).toBe(`network:${ORIGIN}/`);
    });
});
