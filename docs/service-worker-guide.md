# Service Worker ガイド

## 概要

searoute は PWA（Progressive Web App）として動作し、Service Worker を使用してオフライン対応とキャッシュ管理を実現しています。

---

## キャッシュ戦略

### キャッシュ対象
扱うのは同一オリジンの GET のうち、次のものだけ（`getCacheKey`）。それ以外の同一オリジン（`sitemap.xml` など）と別オリジン（地図タイル・航路データ・Nominatim など）は `respondWith` せず、ブラウザの通常の通信に任せる。
- 静的ファイル：`/assets/`・`/img/`・`/style/`・`/css/`・`/data/` 配下、`/manifest.json`、`/apple-touch-icon.png`（`STATIC_PATH_PATTERN`）
- ページ（`request.mode === 'navigate'`）：クエリを除いた URL をキーにする（`/?share=route&...` の共有リンクごとに別々に保存しない）。直近に開いた **10 件**（`MAX_CACHED_PAGES`）だけ残し、古いものから消す。開き直したページは入れ直して最新扱いにする
- install 時の先読み：favicon, apple-touch-icon, icons（`./img/` 配下）と `./style/empty.json`。HTML は先読みしない
- Vite のビルド成果物（`/assets/<name>-<hash>.js|css`）は、初回アクセス時に保存される。オフライン時はこのキャッシュから画面を表示する

### キャッシュ戦略：Network-First with Cache Fallback
1. 上の対象はまずネットワークを試す
2. ネットワーク失敗時のみ、キャッシュ（ページはクエリを除いたキー）から返す
3. ネットワーク成功時はそのレスポンスを保存する（`event.waitUntil` で保存の完了まで Service Worker を生かす）

**メリット**
- 常に最新の HTML・データを取得できる
- 航路詳細ページ（数百件）や共有リンクを開いても、キャッシュが際限なく増えない
- オフライン時も静的リソースと直近に開いたページで基本動作

---

## Service Worker ライフサイクル

### install
- `urlsToCache` リストをキャッシュストレージに登録
- `skipWaiting()` を呼び出し、待機状態を飛ばして即座に activate へ

### activate
- 現行バージョン（`CACHE_NAME`）以外のキャッシュを全削除
- 現行キャッシュ内のハッシュ付きアセット（`/assets/<name>-<hash8>.<ext>`）を名前ごとにまとめ、最後に保存したもの以外（古いハッシュ）を削除する（`pruneStaleAssets`）
- `clients.claim()` を呼び出し、すべての client に適用

### fetch
- GET リクエストのみ処理
- ネットワーク → キャッシュの優先順で動作
- ハッシュ付きアセットを保存したときは、同じ名前の別ハッシュ版をその場で削除する（デプロイを重ねてもキャッシュが肥大化しない）

---

## バージョン管理と更新

### キャッシュバージョンの変更手順
1. [service-worker.js](../public/service-worker.js) の `CACHE_NAME` を更新
   ```javascript
   const CACHE_NAME = 'searoute-v2.X';  // バージョン番号を上げる
   ```
2. 新バージョンで activate 時、旧バージョンのキャッシュが自動削除される

**履歴**
- `searoute-v2.1`：キャッシュ対象を静的ファイルと直近 10 件のページに限定（それまでは同一オリジンの GET をすべて保存しており、航路詳細ページや共有リンクの分だけ増え続けた）。旧キャッシュを破棄するため更新
- `searoute-v2.0`：React + TypeScript 化（Vite のハッシュ付きアセット配信に変更）に合わせて更新。旧 `js/`・`lib/` の個別ファイルキャッシュを破棄し、古いハッシュアセットの掃除を追加
- `searoute-v1.3`：旧 Vanilla JS 版

### Service Worker の更新タイミング
- ブラウザは定期的に (通常 24 時間以内) Service Worker の更新をチェック
- `registration.update()` を呼び出すと即座にチェック（本サイトのコードからは呼び出していない）
- 新バージョンが検出されると `updatefound` イベント発火

### 即時切替（Skipwait）
[`src/entrypoints/serviceWorkerRegistration.ts`](../src/entrypoints/serviceWorkerRegistration.ts)（`main-map.tsx` から呼び出し。index.html のみ登録）では、ページの `load` 後（読み込み済みなら即時）に登録し、以下の仕組みで待機中の Service Worker を即座に切り替える。

```javascript
if (registration.waiting) {
  registration.waiting.postMessage({ type: 'SKIP_WAITING' });
}
```

登録後に `updatefound` で新しい Service Worker を検出した場合も、`installed` になった時点で（既存の controller があるときのみ）同じメッセージを送る。

Service Worker 側の処理。
```javascript
self.addEventListener('message', (event) => {
  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
```

---

## メッセージ API（手動制御）

### SKIP_WAITING
待機中の Service Worker を即座に activate させる

```javascript
navigator.serviceWorker.controller.postMessage({ type: 'SKIP_WAITING' });
```

### PURGE_ALL_CACHES
すべてのキャッシュを削除する（テスト・リセット用）

```javascript
navigator.serviceWorker.controller.postMessage({ type: 'PURGE_ALL_CACHES' });
```

---

## キャッシュ汚染問題と対処

### 問題背景
- 古い Service Worker が旧バージョンのファイル（特に JS）をキャッシュしていると、新バージョンのコードが読み込まれない
- ブラウザの DevTools キャッシュクリアでも Service Worker キャッシュが残ることがある

### 一度限りの緊急リセット（既に実行済み）
2026-07-17 に以下の緊急処置を実施した。
- すべての Service Worker を unregister
- Cache Storage を全削除
- 新バージョンの Service Worker を再登録

この処理は一度限りで、現在のコードには含まれていません（通常運用では動作しません）。

### 再度リセットが必要な場合
以下のコードを `index.html` に一時的に追加する。

```javascript
const runOneTimeReset = async () => {
  const registrations = await navigator.serviceWorker.getRegistrations();
  await Promise.all(registrations.map((registration) => registration.unregister()));

  if ('caches' in window) {
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames.map((cacheName) => caches.delete(cacheName)));
  }

  window.location.reload();
};

runOneTimeReset()
  .then(() => navigator.serviceWorker.register('./service-worker.js'));
```

**注意**：リセット後、必ず上記コードを削除して通常運用に戻してください。

---

## ユーザー側でのキャッシュクリア

ユーザーが手作業でキャッシュをクリアしたい場合の手順は次のとおり。

### Chrome / Edge
1. DevTools を開く（F12）
2. **Application** → **Cache Storage**
3. キャッシュ名（`searoute-vX.X`）を右クリック → **Delete**
4. または **Storage** → **Clear site data** で一括削除

### Firefox
1. DevTools を開く（F12）
2. **Storage** → **Cache Storage**
3. キャッシュを削除

### Safari
1. **設定** → **プライバシー** → **ウェブサイト データを管理**
2. サイトを検索して削除

---

## トラブルシューティング

| 症状 | 原因 | 対策 |
|------|------|------|
| 古いコードが表示される | Service Worker キャッシュが古い | DevTools で Cache Storage を削除 → 再読み込み |
| オフラインで何も表示されない | キャッシュが空 | 新バージョンで一度アクセスしてキャッシュを再構築 |
| Service Worker が登録されない | navigator.serviceWorker が undefined | HTTPS または localhost 環境で確認 |
| 動作が不安定 | 複数バージョンの Service Worker が混在 | 緊急リセット手順を実施 |

---

## 運用上の注意点

1. バージョンを更新するときは `CACHE_NAME` を明確に変更し、旧キャッシュが確実に削除されるようにする
2. 緊急リセットを実行するときは、リセット用のコードをいつ通常のコードに戻すかを先に決めておく
3. ネットワーク優先戦略：常に最新データを取得する仕様のため、データが同期される遅延はない
4. HTTPS 必須：Service Worker は HTTPS（または localhost）でのみ動作する
5. 更新チェック：更新のチェックはブラウザに任せている。新バージョンを検出したら `SKIP_WAITING` で即座に適用する

---

## 参考リンク

- [MDN: Service Worker API](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API)
- [MDN: Cache API](https://developer.mozilla.org/en-US/docs/Web/API/Cache)
- [Google: Workbox - キャッシュ戦略](https://developers.google.com/web/tools/workbox/modules/workbox-strategies)
