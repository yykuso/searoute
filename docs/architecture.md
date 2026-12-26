# アーキテクチャ

## システム構成

![システム構成図](diagrams/system-overview.drawio.svg)

- サイトは静的ファイルだけで、Cloudflare Workers（Static Assets）から配信する。全ページをビルド時に静的生成する。
- 航路・港データは別リポジトリ [searoute-pmtiles](https://github.com/yykuso/searoute-pmtiles) で管理し、R2 から配信する。
- 動的な処理はお問い合わせの受付（Worker）だけ。
- Turnstile のスクリプトは、`/contact` を開いたときだけブラウザが読み込む。
- デプロイの流れは [deployment.md](deployment.md)、画面の仕様は [searoute-spec.md](searoute-spec.md) を参照。

## 使っている技術

版は [package.json](../package.json) を参照。

| 分類 | 技術 |
|---|---|
| 画面 | React + TypeScript（strict）、Vite によるマルチページビルド |
| 地図 | MapLibre GL JS（ワーカーは `?worker&url` でバンドルし setWorkerUrl で指定） |
| 航路データ | PMTiles、JSON |
| 検索 | MapLibre Geocoder + Nominatim |
| 見た目 | Tailwind CSS（`@tailwindcss/vite`）と public/css/。アイコンは Font Awesome Free のインライン SVG |
| PWA | manifest.json と service-worker.js（[ガイド](service-worker-guide.md)） |
| 計測 | Google アナリティクス（Cookie の同意後だけ） |
| お問い合わせ | Cloudflare Workers、Turnstile、Email Routing |

## お問い合わせの流れ

```mermaid
sequenceDiagram
    actor U as 利用者
    participant B as /contact
    participant T as Turnstile
    participant W as Worker
    participant M as メール送信
    U->>B: 入力して送信
    B->>T: 確認
    T-->>B: トークン（5分・1回限り）
    B->>W: POST /api/contact
    W->>W: Origin・回数・サイズ・入力を検証
    W->>T: トークンを検証
    T-->>W: 結果
    W->>M: 運営者へ送信
    M-->>W: 受け付け
    W-->>B: 成功
    B-->>U: 「送信しました」
    Note over B,W: 途中で失敗したら入力を残し、再送できる
```

- 内容は保存せず、ログにも出さない。宛先は Secret で固定し、入力からは決めない。
- 「送信しました」は、Cloudflare がメールを受け付けたことを示す（受信箱への到達ではない）。

## コードの層

依存方向（内向きのみ。`npm run lint` の eslint-plugin-boundaries で検査）。MapLibre・PMTiles を読み込めるのは adapters だけ（CSS を除く。これも lint で検査）。

```mermaid
flowchart TD
    E["**entrypoints/**
    main-*.tsx（ページごと）
    mapApp.tsx · routeListApp.tsx · mountApp.tsx
    afterFirstPaint.ts · prerender.tsx
    mapServices.ts · routeListServices.ts
    serviceWorkerRegistration.ts"]

    P["**presentation/**
    common/ · map/ · routeList/
    routeDetail/ · port/ · infoPages/ · hooks/"]

    AD["**adapters/**
    map/ · data/ · analytics/ · browser/
    geocoding/ · http/ · persistence/ · contact/"]

    A["**application/**
    ports.ts · useCases/ · viewModels/"]

    D["**domain/**
    routeFilter · shareContext
    geoBounds · route · seaRoute
    routePage · portPage · contact"]

    C["**config/**
    layerConfig · routeLayers · mapStyles
    mapColors · routeData · contactForm"]

    E --> P & AD & A
    P --> A & D & C
    AD --> A & D & C
    A --> D & C
    C --> D
```

- presentation は adapters を参照しない。地図ページが必要とするサービスは `presentation/map/mapPageServices.tsx` の `MapPageServices`（地図操作は MapLibre 非依存の `MapHandle`）として宣言し、entrypoints が実装して React Context（`MapServicesProvider`）で注入する。
- 「地図に何を表示しているか」（地図の種類・表示中のレイヤー）は mapViewModel だけが持つ。画面のチェック状態・共有 URL の復元・検索からの有効化は、すべて mapViewModel を通す（layerManager を直接呼ばない）。
- ドロワーの中のボタンの操作は `DrawerActions`（drawerViewModel.ts）として宣言し、mapServices.ts が実装して props で渡す。
- MapLibre のコントロール（レイヤー・航路フィルター）は adapters の `ContainerControl` が空のコンテナを地図へ追加し、React がポータルで中身を描画する。
- ビルド時プリレンダリング（SSG）: vite.config.ts の `searoute-prerender` プラグインがクライアントビルド後に `src/entrypoints/prerender.tsx`（react-dom/server の renderToString）を実行し、各ページの静的マークアップとビルド番号を `dist/*.html` の `#app` に埋め込む。クライアントは `hydrateRoot`（開発サーバーでは空のため `createRoot`）。地図・データ取得は副作用で実行するため、プリレンダリング結果は静的な骨組みだけになる（スクリプト・CSS・E2E が参照する ID などは tests/entrypoints/prerender.test.tsx で確かめる）。
- 航路一覧のビルド時取得: プラグインは `loadPrerenderRouteTables`（lightweight JSON を取得、1 件でも失敗したらビルド失敗）で得た航路データを routeList.html の `#app`（全行）・`<script type="application/json" id="route-list-data">`・`ItemList` JSON-LD として埋め込み、`dist/llms-full.txt` を出力する。クライアントは埋め込みデータがあれば取得せずに ready 状態で開始する。環境変数 `SEAROUTE_SKIP_ROUTE_DATA=1` で取得・埋め込み・llms-full.txt 生成を省略（E2E の webServer で使用）。
- 航路詳細ページのビルド時生成: プラグインは詳細ページ用データ（`RoutePageRecord`）を次の優先順で決める。(1) `SEAROUTE_ROUTE_PAGES_FILE`（プロジェクトルートからの相対パス）があればそのファイル、(2) `SEAROUTE_SKIP_ROUTE_DATA=1` なら詳細ページなし、(3) それ以外は `${ROUTE_DATA_BASE_URL}/lightweight/routePages.json` を取得。dist/routeDetail.html を雛形に `dist/route/<routeId>/index.html` を書き出し、雛形は削除する。一覧の routeId に詳細ページのレコードが無い場合、または routeId が重複している場合はビルドを失敗させる。一覧・ItemList JSON-LD・llms-full.txt のリンク先は詳細ページ。
- 読み込み順序（パフォーマンス）: エントリーは小さく保ち、プリレンダリング済み HTML の初回描画（first-contentful-paint）を待ってから React アプリを動的 import してハイドレーションする（startTransition で分割実行）。MapLibre（約 310KB gzip）は地図生成時（ハイドレーション後の副作用）に動的 import する。
- アイコン: Font Awesome Free のうち使用するアイコンだけを `presentation/common/Icon.tsx` がインライン SVG で描画する（`<i class="fa-solid fa-xxx">` の class は維持）。寸法・位置を再現する CSS は `src/styles/icons.css` で、ビルド時に各 HTML の head へインライン展開する。新しいアイコンは `ICONS` に登録する（未登録だと SVG のない空の `<i>` になり、コンソールに警告が出る）。
- Cookie バナー: index.html head のインラインスクリプトが同意 Cookie の有無で `<html data-cookie-banner="show">` を付け、インライン CSS で HTML 解析中から表示する（JS 無効・同意済みは非表示）。React は閉じた後の非表示のみ管理する。

レイヤーごとの主な責務。

| レイヤー | ファイル | 責務 |
|---|---|---|
| entrypoints | main-map.tsx | マップ画面のエントリー（CSS 読み込み・GA 遅延読み込み・SW 登録。初回描画後に mapApp.tsx を動的 import） |
| entrypoints | mapApp.tsx / mountApp.tsx / afterFirstPaint.ts | React アプリのマウント（startTransition 内で hydrateRoot）と、FCP 後まで読み込みを遅らせる処理 |
| entrypoints | mapServices.ts | マップ画面の Composition Root（adapters → MapPageServices。MapLibre を含む adapters/map/mapFactory は地図生成時に動的 import） |
| entrypoints | main-routeList.tsx / routeListApp.tsx / routeListServices.ts | 一覧画面のエントリー（初回描画後に routeListApp.tsx を動的 import）と Composition Root |
| entrypoints | main-routeDetail.tsx / main-port.tsx | 航路詳細・港ページのエントリー（本文は静的） |
| entrypoints | embeddedMap.ts | 航路詳細・港ページの埋め込み地図を初回描画後に遅延読み込み（失敗したら枠を隠す） |
| entrypoints | main-about.tsx / main-data.tsx / main-terms.tsx / main-privacy.tsx / main-contact.tsx | 案内ページのエントリー（main-contact はフォームの送信も付ける） |
| entrypoints | staticPageAnalytics.ts | 地図以外のページの Cookie 同意とアクセス解析 |
| entrypoints | serviceWorkerRegistration.ts | Service Worker 登録・即時切替 |
| entrypoints | prerender.tsx | ビルド時プリレンダリング（サービスを空実装にして各ページを renderToString） |
| application | ports.ts | ポート（インターフェース）定義 |
| application | useCases/drawerUseCases.ts | 航路・港湾・観光周遊船・空港・座標の選択、共有 URL からの復元、背景クリック |
| application | useCases/shareUseCases.ts | 共有 URL の復元・コピー・対象レイヤー有効化 |
| application | useCases/mapUseCases.ts | 初期表示位置、表示位置の永続化、現在地追従ズーム |
| application | useCases/openRouteWithLayer.ts / useCases/placeSearchUseCases.ts | レイヤーを表示してから航路を開く処理、地名・航路の検索 |
| application | portDrawerInfo.ts | 港ドロワーの発着航路・行き先 |
| application | routeListPublication.ts / routeDetailPublication.ts / portPagePublication.ts / sitemap.ts | 各ページの head・構造化データ・llms-full.txt・sitemap の組み立て |
| application | routeListSnapshot.ts / useCases/loadRouteListTables.ts | 一覧データの埋め込みと読み込み |
| application | viewModels/drawerViewModel.ts | ドロワーの種別・開閉・本文（表示モデル）、ドロワー操作の型（DrawerActions） |
| application | viewModels/mapViewModel.ts | ベースマップ・表示レイヤーの状態管理（唯一の持ち主） |
| application | viewModels/routeFilterViewModel.ts | 航路フィルターの状態管理・Cookie 復元と永続化 |
| application | viewModels/routeListViewModel.ts | 一覧テーブルの読み込み状態・検索クエリ管理 |
| adapters/map | mapFactory.ts | MapLibre 地図生成・標準コントロール・ジオコーダー・ピン |
| adapters/map | geocoderSuggestion.ts / geocoderScrollGuard.ts | 検索候補の表示、検索欄でのスクロール抑止 |
| adapters/map | controlContainer.ts | React で中身を描画する MapLibre コントロールのコンテナ |
| adapters/map | geoJsonLayerAdapter.ts | 港湾・観光周遊船の点（PMTiles）レイヤー・クリックイベント・共有航路のフォーカス |
| adapters/map | airportLayerAdapter.ts | 空港の点と、選んだ空港の路線の弧 |
| adapters/data | airRouteRepository.ts | 空港・航空路線（air-routes-data の GeoJSON）の取得 |
| domain | airRoute.ts | 空港・航空路線の型、行き先のまとめ、大圏の弧の計算 |
| adapters/map | pmtilesLayerAdapter.ts | PMTiles 航路レイヤー追加・フィルター・ズーム・ハイライト |
| adapters/map | layerManager.ts | ベースマップ切替・オーバーレイ追加削除・表示順管理 |
| adapters/map | embeddedRouteMap.ts / portPoints.ts / routeLineLayers.ts | 航路詳細・港ページの埋め込み地図と、その港・航路の線 |
| adapters/map | mapViewportGuard.ts | マップリサイズ監視・moveend の表示位置永続化 |
| adapters/map | drawerSpace.ts | 詳細ドロワーが地図を隠す広さ（移動先の余白・中心のずらし） |
| adapters/map | mapRegistry.ts / mapCamera.ts | 生成済み地図インスタンスの保持・カメラ操作（MapLibre 本体を読み込まずに使う） |
| adapters/http | fetchWithRetry.ts | 再試行つきの fetch |
| adapters/data | dataLoader.ts / routeDetailsRepository.ts / routeListRepository.ts / wikipediaImageAdapter.ts | データ取得・キャッシュ・ローディング制御・画像検索 |
| adapters/geocoding | nominatimGeocodingAdapter.ts | Nominatim 地名検索・逆ジオコーディング |
| adapters/persistence | cookieControl.ts | Cookie の読み書き（SettingsStore） |
| adapters/analytics | googleAnalyticsAdapter.ts / googleAnalyticsLoader.ts | gtag イベント送信、gtag.js 読み込みと Cookie 同意 |
| adapters/browser | browserAdapters.ts | URL・履歴・クリップボード |
| adapters/contact | contactApi.ts / turnstileAdapter.ts | お問い合わせの送信、Turnstile の読み込み |
| presentation/map | MapPage.tsx | 地図ページのルート。初期化順序の管理 |
| presentation/map | DetailDrawer.tsx / detailDrawerController.ts / DrawerBody.tsx | 詳細ドロワー（開閉アニメーション・モバイルスナップ・本文描画） |
| presentation/map | LayerControl.tsx / ControlPanel.tsx / RouteFilterOptions.tsx / layerTiles.tsx | 地図右上の 2 つのボタンとパネル（レイヤー・絞り込み・絵のボタン） |
| presentation/map | touchPanelToggle.ts | コントロールパネルのクリック・タッチ開閉 |
| presentation/map | ContextMenu.tsx / mapPointerInteractions.ts | 右クリックメニュー・長押し |
| presentation/infoPages | InfoPageLayout.tsx / AboutPage.tsx / DataPage.tsx / TermsPage.tsx / PrivacyPolicyPage.tsx / ContactPage.tsx | サイトの案内ページ |
| presentation/infoPages | contactFormBinding.ts | お問い合わせフォームの送信動作 |
| presentation/routeDetail | RouteDetailPage.tsx / routeDetailMap.ts | 航路詳細ページと、埋め込み地図に出す内容の読み取り |
| presentation/port | PortPages.tsx / portMap.ts | 港一覧・港ページと、埋め込み地図に出す内容の読み取り |
| presentation/common | CookieBanner.tsx / toast.tsx / loadingIndicator.tsx / outsideClickHandler.ts | 共通 UI 部品 |
| presentation/common | SiteHeader.tsx / SiteFooter.tsx / Breadcrumbs.tsx / headingStyles.ts / siteInfo.ts | 共通のヘッダー・フッター・パンくず・見出し・運営者情報 |
| presentation/common | StaticCookieBanner.tsx / cookieBannerBinding.ts | 地図以外のページの Cookie バナー |
| presentation/common | embeddedMapData.ts / routeBarStyle.ts | 埋め込み地図のデータ読み取り、一覧の左の帯 |
| presentation/common | Icon.tsx | Font Awesome アイコンのインライン SVG 描画（使用するアイコンを `ICONS` に登録する） |
| presentation/routeList | RouteListPage.tsx | 一覧テーブル・検索・ハイライト |
| presentation/hooks | useViewModelState.ts | ViewModel を useSyncExternalStore で購読 |
| config | layerConfig.ts / routeLayers.ts / mapStyles.ts / mapColors.ts | レイヤー一覧・PMTiles 航路レイヤー・地図スタイル・地図の色の定義 |
| config | routeData.ts / contactForm.ts | 航路データの配信元、お問い合わせフォームの設定 |
| domain | routeFilter.ts / shareContext.ts / geoBounds.ts / route.ts / seaRoute.ts | フィルター正規化・共有 URL・境界計算・航路データ正規化/検索 |
| domain | routePage.ts / portPage.ts | 航路詳細・港ページのデータ型と純関数 |
| domain | contact.ts | お問い合わせの入力検証（画面と Worker で共用） |

## 画面のパターン（MVVM）

本アプリの Presentation 層は MVVM を採用する。

- View: React コンポーネント（JSX 描画、入力イベント、MapLibre コントロールへのポータル描画）
- ViewModel: 画面状態と状態遷移（初期化、検索、フィルター、開閉）
- Model: Domain / Application / Adapter が提供するデータ・操作

主要な ViewModel は以下。

- src/application/viewModels/routeListViewModel.ts
- src/application/viewModels/mapViewModel.ts
- src/application/viewModels/routeFilterViewModel.ts
- src/application/viewModels/drawerViewModel.ts

ViewModel はフレームワーク非依存で、React からは `useViewModelState`（useSyncExternalStore）で購読する。Entrypoint は Composition Root として依存を組み立てて注入し、業務ルールは Domain / Application 側へ委譲する。
