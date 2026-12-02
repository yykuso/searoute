# おでかけ航路マップ

日本全国の旅客船・フェリー航路情報を地図で探せるWebアプリケーションです。時刻表や公式サイトへのリンクも充実、旅行計画に便利です。

デモサイト: [https://searoute.info/](https://searoute.info/)

## 特徴

- 日本全国の航路をインタラクティブな地図上で可視化
- 国内航路、国際航路、韓国航路を網羅した豊富な航路情報
- 時刻表リンクから各航路の時刻表や公式サイトへ直接アクセス
- PWA に対応し、スマートフォンでもアプリのように利用可能
- 複数の地図スタイル: OpenStreetMap、衛星画像、国土地理院など

## 技術スタック

- フレームワーク: React 19 + TypeScript（strict）/ Vite 8（マルチページ。各ページの HTML は `pages/`）
- 地図ライブラリ: MapLibre GL JS 6.18.0 / MapLibre Geocoder 1.9.4 / PMTiles 4.5.0（npm パッケージ）
- 航路データ配信: PMTiles + lightweight JSON（`https://pmtiles.searoute.info/`）
- スタイリング: Tailwind CSS 4（`@tailwindcss/vite`）+ 静的CSS（`public/css/`）
- アイコン: Font Awesome Free 7.3.1（`@fortawesome/free-solid-svg-icons` / `@fortawesome/free-brands-svg-icons`）。使用分だけをインライン SVG で描画
- テスト: Vitest + React Testing Library / Playwright
- 静的解析: ESLint + eslint-plugin-boundaries（レイヤー依存ルール）
- ホスティング: Cloudflare Pages（`.cloudflare/build.sh` → `deploy/`）

## セットアップ & 開発

```bash
npm install        # 依存パッケージのインストール
npm run dev        # 開発サーバー
npm run build      # 型チェック + 本番ビルド（dist/）
npm run preview    # ビルド成果物の確認
npm run typecheck  # 型チェックのみ
npm run lint       # ESLint（レイヤー境界チェックを含む）
npm test           # 単体テスト
npm run test:e2e   # E2E テスト（ビルド成果物に対して実行）
```

- 開発サーバーは `http://127.0.0.1:5173/` で起動します（ポート固定。使用中なら起動しません）。Cloudflare Quick Tunnel（`*.trycloudflare.com`）経由のアクセスも許可しています。
- 航路データ（`https://pmtiles.searoute.info/`）は本番のオリジンにしか CORS を許可していないため、開発サーバーでは `/__route-data` のプロキシ経由で取得します（`vite.config.ts` の `devRouteDataProxy`）。ビルド・プレビュー・テストでは本番の URL を直接使います。
- `npm run preview` は `http://localhost:4173/` で起動します。`npm run test:e2e` は `npm run build` のあと `http://127.0.0.1:4173` でプレビューを起動して検証します。
- Windows では、`npm test` を大文字のドライブ名（`C:\`）で始まるカレントディレクトリから実行してください。Git Bash などで `c:\` のように小文字になっていると、Vitest がモジュールを二重に読み込み、全テストが失敗します。

## デプロイ

Cloudflare Pages が `.cloudflare/build.sh` を実行し、`deploy/` を公開します。

1. ビルド番号（コミット SHA の先頭7桁）を `VITE_BUILD_NUMBER` に設定する
2. `npm ci` と `npm run build` を実行し、`dist/` を `deploy/` に移す
3. `deploy/data`・`deploy/style` の JSON / GeoJSON と `deploy/manifest.json` を最小化する（GeoJSON の数値は小数第5位に丸める）
4. `deploy/css` の CSS を esbuild で最小化する
5. `main` ブランチのときだけ `robots.txt` を生成する。`sitemap.xml` は Vite のプリレンダリングで生成し（航路詳細の `lastmod` は情報確認日 `lastChecked`）、`main` 以外では削除する

地図タイルの API キーはビルド時の環境変数から読みます。Cloudflare Pages の環境変数（本番・プレビューの両方）に設定し、ローカルで確認するときは `.env.local` に同じ変数を書きます。未設定のときは、そのタイルだけが表示されません。

| 変数 | 用途 |
|---|---|
| `VITE_ARCGIS_API_KEY` | Esri World Imagery（ArcGIS Location Platform。リファラー制限をかけて発行する） |
| `VITE_THUNDERFOREST_API_KEY` | Thunderforest Transport |

キーはビルド後の JS に入り、ブラウザから見えます。環境変数にするのは、リポジトリに載せないためと差し替えを楽にするためです。

### お問い合わせの Worker

`workers/contact/` は Workers Builds が `main` から `npx wrangler deploy -c workers/contact/wrangler.jsonc` でデプロイします。監視パスは `workers/contact/*`・`src/domain/contact.ts`・`package.json`・`package-lock.json`、プレビュービルドは無効です。Secret の `TURNSTILE_SECRET` と `CONTACT_TO`（Email Routing で検証済みの受信先）は Cloudflare だけに登録します。

ローカルでは `workers/contact/.dev.vars.example` を `.dev.vars` にコピーし、`npm run dev` と `npm run dev:contact` を起動します。メールは実際には送られません。

## データソース

- 航路データ: 独自に収集・作成
- 港湾データ: 独自に収集・作成
- 地図タイル: OpenStreetMap、国土地理院、Esri

## プロジェクト構成

```
searoute/
├── pages/                       # Vite のエントリー HTML（index / routeList / routeDetail / privacy / about / data / terms / contact。head の SEO/OGP/解析設定を含む。ビルドでは dist 直下へ書き出す）
├── public/                      # そのまま配信する静的ファイル（data/ style/ img/ css/ manifest.json service-worker.js llms.txt 等）
├── src/
│   ├── domain/          # 純粋なドメインロジックと型（外部依存なし）
│   ├── config/          # レイヤー定義・地図スタイル設定（純データ）
│   ├── application/     # ユースケース・ViewModel・ポート定義（DOM/MapLibre/React 非依存）
│   ├── adapters/        # ポートの実装（MapLibre, PMTiles, Cookie, fetch, Nominatim, Wikipedia, GA）
│   ├── presentation/    # React コンポーネント・フック（common/ map/ routeList/）。サービスは Context で注入され adapters を直接参照しない
│   ├── entrypoints/     # Composition Root（main-*.tsx が初回描画後に mapApp.tsx / routeListApp.tsx を動的 import してハイドレーション、Service Worker 登録）
│   └── styles/          # Tailwind 入力・アイコン用 CSS（icons.css。HTML head へインライン展開）
├── sprite-src/          # スプライト元 SVG（配信対象外）
├── docs/                # 仕様書・補助ドキュメント
├── tests/               # Vitest / Playwright テスト（src と同じ層構成。E2E は tests/e2e/）
├── workers/contact/     # お問い合わせの受付（Cloudflare Workers。Pages とは別にデプロイ）
└── .cloudflare/build.sh # Cloudflare Pages のビルドスクリプト
```

依存は内向きのみ（domain ← application ← adapters / presentation ← entrypoints）。`npm run lint` で検査します。

- ViewModel（application）はフレームワーク非依存。React は `useViewModelState`（useSyncExternalStore）で購読します。
- 地図ページの UI が必要とするサービスは `presentation/map/mapPageServices.tsx` の `MapPageServices` として定義し、`entrypoints/mapServices.ts` が adapters を組み合わせて実装し、`MapServicesProvider` で注入します。
- MapLibre のコントロール（ハンバーガー・レイヤー・航路フィルター）は adapters の `ContainerControl` が空のコンテナを追加し、React がポータルで中身を描画します。
- ビルド時プリレンダリング（SSG）: `npm run build` の最後に `src/entrypoints/prerender.tsx` を SSR で描画し、`dist/*.html` の `#app` に静的 HTML（見出し・一覧の検索 UI 等）を埋め込みます。クライアントは `hydrateRoot` で引き継ぐため、コンポーネントは描画中に window / document / Cookie を参照せず、副作用内で参照してください。Cookie バナーの表示判定は index.html head のインラインスクリプトが `html[data-cookie-banner]` を付けて CSS で行います。
- 航路一覧のビルド時データ: ビルド時に `https://pmtiles.searoute.info/lightweight/*.json` を取得し、`dist/routeList.html` に全航路の行・`route-list-data`（JSON）・`ItemList` JSON-LD を埋め込み、`dist/llms-full.txt`（全航路のテキスト一覧）を生成します。取得に失敗するとビルドも失敗します。ネットワークを使わない検証（E2E など）は `SEAROUTE_SKIP_ROUTE_DATA=1` で取得・埋め込みを省略できます。
- 航路詳細ページ: ビルド時に `lightweight/routePages.json`（`SEAROUTE_ROUTE_PAGES_FILE` でローカルファイルに差し替え可）から `dist/route/<routeId>/index.html` を静的生成します。一覧の航路に対応する詳細データが無い場合はビルドが失敗します。
- 初回表示の高速化: React アプリは静的 HTML の初回描画（FCP）後に動的 import してハイドレーションし、MapLibre は地図生成時に動的 import します。
- アイコンは Font Awesome Free 7.3.1 のうち使用分だけをインライン SVG で描画します（位置合わせ用 CSS は `src/styles/icons.css`）。新しいアイコンを使うときは、`presentation/common/Icon.tsx` の `ICONS` に登録してください。未登録のアイコンは SVG のない空の `<i>` になり、コンソールに警告が出ます。

## 仕様書

- [docs/searoute-spec.md](docs/searoute-spec.md): 機能仕様、状態管理、回帰テスト観点をまとめた設計書
- [docs/service-worker-guide.md](docs/service-worker-guide.md): Service Worker のキャッシュ戦略と更新手順
- [docs/style-layers.md](docs/style-layers.md): 地図スタイル `public/style/maptiler-basic-ja-custom.json` のレイヤー一覧

## ライセンス

MIT License

Copyright (c) 2026 [@yy_kuso](https://x.com/yy_kuso)

このソフトウェアは著作権表示および本許諾表示を含む場合に限り、改変・再配布が可能です。

## 作者

[@yy_kuso](https://x.com/yy_kuso)