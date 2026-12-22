const CACHE_NAME = 'searoute-v2.1';
const urlsToCache = [
  './style/empty.json'
];

// 保存する静的ファイル（同一オリジン）。これ以外の同一オリジン（sitemap.xml など）と別オリジン（地図タイル・航路データ）は扱わない
const STATIC_PATH_PATTERN = /^\/(?:(?:assets|img|style|css|data)\/|manifest\.json$|apple-touch-icon\.png$)/;
// オフライン用に残すページ（HTML）の件数。航路詳細ページは数百あるため、直近に開いたものだけ残す
const MAX_CACHED_PAGES = 10;

/**
 * キャッシュのキー（扱わないリクエストは null）
 * ページはクエリを除いた URL にする（?share=... の共有リンクごとに別々に保存しない）
 */
function getCacheKey(request) {
  if (request.method !== 'GET') return null;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return null;
  if (request.mode === 'navigate') return url.origin + url.pathname;
  // /css/ はビルド時に ?v=<内容のハッシュ> を付けて読み込む（vite.config.ts）。版ごとに溜めず 1 件だけ残す
  if (url.pathname.startsWith('/css/')) return url.origin + url.pathname;
  return STATIC_PATH_PATTERN.test(url.pathname) ? request.url : null;
}

function isPageKey(url) {
  return !STATIC_PATH_PATTERN.test(new URL(url).pathname);
}

/** 保存済みのページを新しい順に MAX_CACHED_PAGES 件まで残す（キャッシュは挿入順） */
function prunePages(cache) {
  return cache.keys().then((requests) => {
    const pages = requests.filter((request) => isPageKey(request.url));
    return Promise.all(pages.slice(0, Math.max(0, pages.length - MAX_CACHED_PAGES)).map((request) => cache.delete(request)));
  });
}

/** レスポンスを保存する。ページは一度消してから入れ直し、最新として末尾に並べる */
function storeResponse(key, response) {
  return caches.open(CACHE_NAME).then((cache) => {
    if (isPageKey(key)) {
      return cache.delete(key)
        .then(() => cache.put(key, response))
        .then(() => prunePages(cache));
    }
    return cache.put(key, response)
      .then(() => (getAssetGroup(key) ? pruneStaleAssets(key) : undefined));
  });
}

// Vite のハッシュ付きアセット（/assets/<name>-<hash8>.<ext>）。同名の古いハッシュを掃除するために使う
const HASHED_ASSET_PATTERN = /\/assets\/(.+)-[A-Za-z0-9_-]{8}(\.[a-z0-9]+)$/;

function getAssetGroup(url) {
  const match = new URL(url).pathname.match(HASHED_ASSET_PATTERN);
  return match ? match[1] + match[2] : null;
}

/**
 * 同じアセット名の古いハッシュ版を削除する（キャッシュは挿入順のため、各名前で最後に保存したものを残す）
 * keepUrl を指定した場合は、その URL と同名の他バージョンだけを削除する
 */
function pruneStaleAssets(keepUrl) {
  const keepGroup = keepUrl ? getAssetGroup(keepUrl) : null;
  return caches.open(CACHE_NAME).then((cache) => cache.keys().then((requests) => {
    const latestByGroup = new Map();
    requests.forEach((request) => {
      const group = getAssetGroup(request.url);
      if (group) latestByGroup.set(group, request.url);
    });
    if (keepGroup) latestByGroup.set(keepGroup, keepUrl);
    return Promise.all(requests
      .filter((request) => {
        const group = getAssetGroup(request.url);
        if (!group || (keepGroup && group !== keepGroup)) return false;
        return latestByGroup.get(group) !== request.url;
      })
      .map((request) => cache.delete(request)));
  }));
}

function clearAllCaches() {
  return caches.keys().then((cacheNames) => {
    return Promise.all(cacheNames.map((cacheName) => caches.delete(cacheName)));
  });
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        return cache.addAll(urlsToCache);
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames
            .filter((cacheName) => cacheName !== CACHE_NAME)
            .map((cacheName) => caches.delete(cacheName))
        );
      })
      .then(() => pruneStaleAssets())
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (!event.data || !event.data.type) {
    return;
  }

  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }

  if (event.data.type === 'PURGE_ALL_CACHES') {
    event.waitUntil(clearAllCaches());
  }
});

self.addEventListener('fetch', (event) => {
  const key = getCacheKey(event.request);
  if (!key) {
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.ok) {
          event.waitUntil(storeResponse(key, response.clone()));
        }
        return response;
      })
      .catch(() => caches.match(key))
  );
});
