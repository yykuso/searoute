# おでかけ航路マップ 仕様書

## 1. 文書の目的

この文書はおでかけ航路マップの現行仕様を整理し、機能改修時の影響確認と回帰テストの基準として利用する設計書である。

主な用途は以下の通り。

- 仕様の基準線を明文化する
- 改修時に確認すべき振る舞いを明確にする
- 画面、データ、状態管理、外部依存の関係を把握しやすくする
- 手動テスト観点を漏れにくくする

## 2. 対象範囲

対象は Cloudflare Pages 上で配信される静的 Web アプリケーション全体と、お問い合わせの受付。

- マップ画面: index.html
- 航路一覧画面: routeList.html（日本国内）/ internationalRouteList.html（国際）/ overseasRouteList.html（海外の国の一覧）/ overseasRouteList/<地域>.html（海外の地域ごと）
- 航路詳細ページ: routeDetail.html（雛形。/route/<routeId>/）
- 港一覧・港ページ: port.html（雛形。/port/・/port/<placeId>/）
- サイト情報ページ: about.html
- データ・ライセンスページ: data.html
- 利用規約ページ: terms.html
- お問い合わせページ: contact.html（受付は workers/contact）
- プライバシーポリシーページ: privacy.html
- PWA 関連: public/manifest.json, public/service-worker.js
- データ表示ロジック: src 配下の React + TypeScript モジュール群
- 航路データ: `https://pmtiles.searoute.info/` から配信する PMTiles と JSON
- 港湾データ: `https://pmtiles.searoute.info/lightweight/portData.geojson`
- AI・クローラー向け出力: public/llms.txt、ビルド時に生成する llms-full.txt、航路一覧の構造化データ、public/404.html、public/ads.txt（AdSense の所有確認。広告はまだ配信しない）

対象外。

- 航路データ作成ツールの詳細仕様
- データ入力ワークフロー

## 3. システム概要

本サイトは日本国内外の旅客船・フェリー航路情報を地図上で探索できる静的 Web アプリである。利用者は地図上の航路や港湾をクリックして詳細情報を確認し、外部の時刻表や公式サイトへ遷移できる。

主要な利用シナリオは以下。

- 地図上で航路を探す
- 航路の事業者名、航路名、運行頻度、備考、船名を確認する
- 航路の公式サイトや時刻表を開く
- 港湾位置を地図上で確認する
- 一覧ページで航路を検索する
- 港や島から、発着する航路と行ける場所を調べる
- データの修正依頼や要望を送る
- スマートフォンで PWA として利用する

## 4. 画面構成

### 4.1 マップ画面

対象ファイル。

- index.html
- src/entrypoints/main-map.tsx / src/entrypoints/mapServices.ts
- src/presentation/map/MapPage.tsx（ルートコンポーネント）
- src/presentation/map/DetailDrawer.tsx / detailDrawerController.ts / DrawerBody.tsx
- src/presentation/map/LayerControl.tsx / RouteFilterControl.tsx / DestinationControl.tsx
- src/presentation/map/ContextMenu.tsx / mapPointerInteractions.ts / touchPanelToggle.ts
- src/presentation/common/（SiteHeader / SiteFooter / CookieBanner / toast / loadingIndicator）
- src/adapters/map/mapFactory.ts / controlContainer.ts / geoJsonLayerAdapter.ts / pmtilesLayerAdapter.ts / layerManager.ts
- src/config/layerConfig.ts

主要 UI 要素。

- MapLibre GL JS ベースの地図
- ベースマップ・オーバーレイ・データレイヤー切替 UI
- 詳細ドロワー
- 検索ボックス
- 共通ヘッダー
- コンテキストメニュー
- 設定ウィンドウ
- 情報ウィンドウ
- ローディング表示

### 4.2 航路一覧画面

対象ファイル。

- routeList.html / internationalRouteList.html / overseasRouteList.html / overseasRegion.html（地域ごとのページの雛形。プリレンダリングで `overseasRouteList/<地域>.html` に展開する）
- src/entrypoints/main-routeList.tsx / src/entrypoints/routeListServices.ts
- src/presentation/routeList/RouteListRoot.tsx（ページの振り分け）/ RouteListPage.tsx / OverseasRouteListPage.tsx / RouteListTabs.tsx / RouteTable.tsx
- src/domain/routeListPath.ts（各ページの場所と見出しの id）
- src/application/viewModels/routeListViewModel.ts
- src/adapters/data/routeListRepository.ts
- src/application/routeListSnapshot.ts（埋め込みデータの直列化・復元）
- src/application/useCases/loadRouteListTables.ts（ビルド時の一覧データ取得）
- src/application/routeListPublication.ts（JSON-LD・llms-full.txt の生成）/ overseasListPublication.ts（海外の地域ページの head）
- src/entrypoints/prerender.tsx（ビルド時の描画とデータ取得）

主要 UI 要素。

- 日本国内・海外国内・国際航路のページを行き来するタブ
- 国内航路一覧テーブル（/routeList）
- 国際航路一覧テーブル（/internationalRouteList）
- 海外の地域と国の一覧（/overseasRouteList）と、地域ごとの海外の国内航路一覧テーブル（/overseasRouteList/<地域>）
- キーワード検索フォーム
- リセットボタン

### 4.3 航路詳細ページ

`/route/<routeId>/` の静的ページ。ビルド時に航路ごとに生成する（seaRoute_limited は対象外）。

対象ファイル。

- routeDetail.html（雛形。プリレンダリングで `route/<routeId>/index.html` に展開し、dist からは消す）
- src/entrypoints/main-routeDetail.tsx
- src/presentation/routeDetail/RouteDetailPage.tsx / routeDetailMap.ts（埋め込み地図）
- src/domain/routePage.ts（データ型・メタ情報・構造化データ）
- src/application/routeDetailPublication.ts（ページ単位の生成）

主要 UI 要素。

- 共通ヘッダー
- 航路情報（事業者・航路名・船名・運航情報・公式サイトなど）と寄港地
- 埋め込み地図（初回描画後に遅延読み込み。MapLibre と既存の pmtiles を routeId で絞って描画し、範囲は bbox（無ければ寄港地）に合わせる）
- 地図ページ・一覧ページへのリンク

### 4.4 港一覧・港ページ

港一覧（`/port/`）と、港・島ごとのページ（`/port/<placeId>/`）。ビルド時に `lightweight/portPages.json` から静的生成する（雛形は pages/port.html）。

対象ファイル。

- src/entrypoints/main-port.tsx
- src/presentation/port/
- src/domain/portPage.ts / src/application/portPagePublication.ts

主要 UI。

- 発着する航路と行き先（それぞれのページへのリンク）
- 埋め込み地図（初回描画後に遅延読み込み）

### 4.5 サイトの案内ページ

サイト情報（`/about`）・データ・ライセンス（`/data`）・利用規約（`/terms`）・プライバシーポリシー（`/privacy`）・お問い合わせ（`/contact`）の静的ページ。レイアウトは共通（src/presentation/infoPages/InfoPageLayout.tsx）。

対象ファイル。

- about.html / data.html / terms.html / privacy.html / contact.html
- src/entrypoints/main-about.tsx / main-data.tsx / main-terms.tsx / main-privacy.tsx / main-contact.tsx
- src/presentation/infoPages/

お問い合わせ（`/contact`）の動作は CONTACT-01 を参照。

### 4.6 地図以外のページの Cookie 同意とアクセス解析

地図以外のページも、地図画面と同じ Cookie 同意（`cookieConsent` Cookie）でアクセス解析を読み込む。

- 同意済みなら Google アナリティクスを遅延読み込みする。未同意なら読み込まず、Cookie バナーを閉じた時点で同意を保存して読み込む（src/entrypoints/staticPageAnalytics.ts）
- バナー（src/presentation/common/StaticCookieBanner.tsx）はビルド時に body 末尾へ置き、React ではハイドレーションしない。プライバシーポリシーへのリンクは `/privacy`
- 表示判定は head のインライン CSS・スクリプトで HTML 解析中に決める（vite.config.ts が `searoute:cookie-banner-head` を置き換える）
- 地図以外のページの共通フッター（SiteFooter）に、サイトの案内ページとお問い合わせへのリンクを置く

## 5. データモデル

### 5.1 航路データ

航路データは PMTiles と詳細 JSON の組み合わせで構成される（設定は src/config/routeLayers.ts）。

- PMTiles: 線形データと最小限の属性を保持する。4 種類の航路を 1 つのファイル `https://pmtiles.searoute.info/searoute.pmtiles` に収め、source-layer で分ける
- 詳細 JSON: routeId ごとに 1 ファイル（`https://pmtiles.searoute.info/details/<フォルダ>/<routeId>.json`）。フォルダは source-layer 名、datasetName の順に試し、取得できなければ空の詳細として扱う
- 一覧用 JSON: 航路一覧画面が読み込む（`https://pmtiles.searoute.info/lightweight/<source-layer>.json`。期間限定航路は一覧に含めない）
- 詳細ページ用 JSON: `https://pmtiles.searoute.info/lightweight/routePages.json`。航路詳細ページのビルド時データで、`records` に航路ごとの情報（routeId・layer・businessName・routeName・url・info・freq・freqInfo・car・bike・bicycle・shipName・note・bbox・lastChecked・ports）を持つ。searoute-pmtiles の `scripts/generate-lightweight-json.mjs` が生成し、既存の lightweight JSON と一緒に R2 へアップロードする。seaRoute_limited は含めない

主なデータセット。

| レイヤー ID | source-layer | datasetName |
|---|---|---|
| geojson_sea_route | seaRoute | seaRoute |
| geojson_international_sea_route | seaRoute_international | internationalSeaRoute |
| geojson_overseas_sea_route | seaRoute_overseas | seaRouteOverseas |
| geojson_limited_sea_route | seaRoute_limited | limitedSeaRoute |

主なプロパティ。

- routeId: 航路識別子
- lineId: 航路区間識別子
- businessName: 事業者名
- routeName: 航路名
- portName1, portName2: 区間の両端港名
- color: 航路表示色
- freq: 線幅計算用の頻度指標
- freqInfo: 運行頻度表示文言
- info: 補足情報
- shipName: 船名一覧
- url: 時刻表または公式サイト URL
- note: 状態属性

### 5.2 note の意味

- null または未設定: 通常航路
- season: 季節運航
- suspend: 運休・休止中

この note 値は表示スタイル、一覧の行スタイル、表示フィルターに影響する。

### 5.3 港湾データ

港湾・観光周遊船の点は航路と同じ `searoute.pmtiles`（`port`・`seaRoute_cruise` レイヤー、ズーム 7 から）で描く。発着航路などの港湾データは、点を選んだときに searoute-pmtiles の乗り場マスター（`ports/ports.geojson`）から生成した `lightweight/portData.geojson` を航路データと同じ配信元から読み込む。主なプロパティは乗り場 ID（`portId`）と港名（`portName`）である。

## 6. アーキテクチャ

[architecture.md](architecture.md) を参照。

## 7. 機能仕様

機能仕様は以下の共通フォーマットで記述する。

- 目的
- 入力または対象
- 期待動作
- 受け入れ条件

### 7.1 MAP-01 初期表示

目的。

利用者がページを開いた直後に、保存済み状態または既定状態で地図を表示する。

入力。

- Cookie の baseMap
- Cookie の overlayLayers
- Cookie の currentLayer
- Cookie の mapCenter
- Cookie の mapZoom

期待動作。

- Cookie が存在する場合は保存済みの地図種別、表示レイヤー、中心座標、ズームを復元する
- Cookie が存在しない場合は既定状態で初期表示する
- 既定のデータレイヤーは日本国内航路と港である（保存済みの設定がある場合はそちらを優先する）
- 地図ロード完了後に詳細ドロワー領域を表示可能にする

受け入れ条件。

- 画面リロード後も前回の中心座標とズームが維持される
- 航路・港のレイヤーが再現される
- ベースマップと重ねて表示のレイヤーは、最後に開いてから 7 日以内なら再現され、過ぎていれば既定に戻る

### 7.2 MAP-02 ベースマップ切替

目的。

利用者が背景地図を切り替えられるようにする。

対象種別。

- OSM Custom
- OSM Bright
- OSM Planet
- 地理院 標準
- 地理院 淡色
- 白地図（自作。`public/style/blank-style.json`。海・国境・州や県の境・国名だけを描き、世界中で使える。国名は航路より上に出す）
- OpenTopoMap
- TransportMap

期待動作。

- ベースマップ変更時に既存の GeoJSON / Tile オーバーレイ状態を維持する
- 必要に応じて raster レイヤーを削除・再追加する
- 利用者が切り替えたときと、保存済みの地図で開いたときに baseMap を Cookie に保存する

受け入れ条件。

- 切替後もデータレイヤーが消えない
- 港マーカー画像が必要時に再登録される
- 再読み込み後に切替結果が保持される

### 7.3 MAP-03 オーバーレイ / データレイヤー切替

目的。

利用者が raster オーバーレイと GeoJSON データレイヤーを個別に表示・非表示できるようにする。

対象オーバーレイ。

- tile_gsi_photo
- tile_gsi_relief
- tile_esriimagery
- tile_railwaymap
- tile_openseamap

対象 GeoJSON レイヤー。

- geojson_port（港。既定で表示。点はズーム 7 から）
- geojson_cruise（観光周遊船。既定は非表示）
- geojson_sea_route
- geojson_international_sea_route
- geojson_overseas_sea_route（前の名前 `geojson_KR_sea_route` は、共有 URL と Cookie から読むときに読み替える）
- geojson_airport（空港・航空路線。既定は非表示。弧は geojson_air_routes）
- geojson_limited_sea_route（期間限定航路。運航中の航路がないため選択肢に出していない）

期待動作。

- レイヤー追加時にソースとレイヤーを正しく登録する
- レイヤー削除時に関連レイヤーとソースを削除する
- レイヤー順序は layerPriorities に従う。空港・航空路線は、船の航路・港・観光周遊船より上に描く
- 重ねて表示のレイヤーは overlayLayers、航路・港のレイヤーは currentLayer として Cookie に保存する

受け入れ条件。

- チェックボックス操作で表示状態が切り替わる
- 同一レイヤー追加時に二重登録しない
- 非表示後に再表示しても動作が壊れない

### 7.4 MAP-04 航路描画

目的。

航路種別ごとに線・ラベルを描画し、属性に応じた表示差分をつける。

期待動作。

- 各航路レイヤーは outline, solidline, dashline, thinline, name で構成される
- note に応じて通常線、季節線、休止中線を描き分ける
- color があれば線色と文字色に反映する
- freq に応じてズーム別に線幅を変化させる
- ラベルはズームに応じて事業者名、航路名の表示量を変える

受け入れ条件。

- season は破線、suspend は細い点線として表示される
- ラベルが線上に追従する
- 航路種別ごとにデータソースが正しい

### 7.5 MAP-05 港湾描画

目的。

港湾位置をマーカーと港名で表示する。

期待動作。

- port_marker・cruise_marker（丸）の画像を登録する
- 港湾データソースを読み込む
- シンボルレイヤーとしてアイコンと名称を表示する

受け入れ条件。

- 港湾レイヤーを ON にするとアイコンと名称が表示される
- スタイル変更後も再表示可能である

### 7.6 MAP-06 航路クリック詳細

目的。

利用者が航路をクリックした際に、詳細ドロワーで情報を確認できるようにする。

表示内容。

- 事業者名
- 事業者名の補助表記
- 航路名
- 選択区間名
- 運行頻度
- 補足情報
- 船名一覧
- 船の画像（Wikipedia で見つかった場合のみ）
- 外部リンク

期待動作。

- クリック対象の properties と routeId ごとの詳細 JSON を詳細ドロワーに反映する
- 事業者名に全角括弧が含まれる場合は主表記と副表記に分離する
- 航路名または区間名クリックでズーム関数を呼ぶ
- marker_click イベントを計測する

受け入れ条件。

- 情報が欠損している項目はセクションを表示しない
- URL が不正でも画面生成自体は失敗しない
- HTML エスケープにより表示文字列が壊れにくい

### 7.7 MAP-07 港湾クリック詳細

目的。

利用者が港をクリックした際に、港湾情報を詳細ドロワーで確認できるようにする。

表示内容。

- 港名
- Google マップ検索リンク
- 補足情報

期待動作。

- 港名に 港 または 桟橋 を含まない場合は検索語に 港 を補う
- 詳細ドロワーに Google マップへのリンクを表示する

受け入れ条件。

- 港名クリック後にドロワーが開く
- 情報がない場合でも最低限の地図リンクは表示される

### 7.7.1 MAP-07A 空港・航空路線

目的。

世界の空港と、そこから飛ぶ定期旅客路線を確認できるようにする。

期待動作。

- レイヤーをオンにすると、路線のある空港を飛行機の印で表示する。混み合うところは路線の多い空港を優先し、ズーム 5 から名前を出す
- 空港をクリックすると、その空港の路線だけを大圏の弧で描き、行き先・航空会社・季節運航・未確認の印を詳細ドロワーに出す
- 弧は国内線（同じ国）を紫、国際線をオレンジで描く。ドロワーの「国内線」「国際線」の切り替えにも同じ色を付け、凡例を兼ねる
- 行き先は路線の多い空港から並べ、国際線は行き先の多い国から国ごとにまとめる。最初は国内線を出し、なければ国際線を出す
- 行き先を押すと、その空港へ移動して選び直す
- 弧は、別のものを選ぶ・何もない場所をクリックする・ドロワーを閉じる・レイヤーをオフにすると消える。弧はクリックできない
- 空港はレイヤーをオンにしたとき、路線は最初に空港を選んだときに読み込む
- 路線を読み込めないときはドロワーに知らせ、もう一度選ぶと読み直す
- 共有 URL は空港の座標を指す（空港そのものの共有は未対応）

データは [air-routes-data](https://github.com/yykuso/air-routes-data)（CC BY-SA 4.0）で管理し、`https://air-routes.searoute.info/` から配信する。航路データとはライセンスが違うため、混ぜない。

### 7.8 MAP-08 航路ズームとハイライト

目的。

利用者が航路全体または区間を地図上で見つけやすいようにする。

期待動作。

- routeId または routeId + lineId から対象 feature を取得する
- source キャッシュがなければ map ソースからフォールバック取得する
- feature 群から境界ボックスを計算する
- ドロワー表示状態に応じて fitBounds の padding を調整する
- 対象 feature を route-highlight として強調表示する
- 別地点クリックまたはドロワー閉鎖でハイライトを解除する

受け入れ条件。

- 航路名クリックで航路全体へズームする
- 区間名クリックで区間または routeId フォールバック対象へズームする
- ハイライトが二重に残らない

### 7.9 MAP-09 休止中航路の表示設定

目的。

利用者が休止中航路の表示有無を切り替えられるようにする。

期待動作。

- フィルターコントロールの suspend チェックで切り替える
- routeFilters Cookie に状態を保存する
- 互換維持のため showSuspendedRoutes Cookie も保存する
- OFF 時は thinline を非表示にし、outline と name は suspend を除外する
- ON 時は元のフィルターを復元する

受け入れ条件。

- トグル変更後に即座に表示が変わる
- 再読み込み後も設定が維持される

### 7.10 MAP-10 地名・航路検索

目的。

利用者が地名や航路名で検索し、地図位置の移動や航路の表示ができるようにする。

期待動作。

- Geocoder UI を top-left に表示する
- 入力中は検索せず、Enter で検索する（Nominatim の利用規約でオートコンプリートは禁止）。Enter の時点では地図を動かさない
- 地名: Nominatim の forward geocode を利用し、候補結果から中心座標を算出する。選ぶとその地点へ移動して赤いピンを立てる
- Nominatim へのリクエスト（地名検索・逆ジオコーディング）は 1 秒に 1 回以下にし、検索語は URL エンコードする
- 航路: 一覧用 JSON（lightweight。国内・国際・海外の国内）の航路名・事業者名・船名から探し、地名の候補より先に最大 5 件出す。全角半角・大文字小文字・空白の違いは無視する。JSON は最初の検索で読み込む
- 候補の表示: 航路は船のアイコンで 1 行目に航路名・2 行目に事業者名、地名はピンのアイコンで表示する。名前は HTML エスケープする
- 航路の候補を選ぶと、検索欄を空に戻し、そのレイヤーが無効なら有効にして（レイヤーコントロールのチェックも付ける）、共有URLの復元と同じ手順で航路の範囲へ移動・強調し、詳細ドロワーを開く
- PC・タブレット（幅 768px 以上）では検索欄を幅 480px に広げる。入力欄のブラウザ標準の消去ボタンは出さない

受け入れ条件。

- 一般的な地名で候補が返る
- 航路名・事業者名・船名の一部で航路の候補が返る
- API 失敗時に画面全体が壊れない（地名の検索が失敗しても航路の候補は出る）

### 7.10.1 MAP-10A 地域・国を選んで移動

目的。

日本の地域や海外の国を選んで、地図をそこへ動かせるようにする。

期待動作。

- 右上の 3 つ目のボタン（地球）で行き先のパネルを開く。日本は地域（src/config/japanAreas.ts）、海外は地域のタブから国を選ぶ
- 国の一覧と映す範囲は `lightweight/overseasCountries.json`（航路データ側で生成）から、パネルを開いたときに 1 回だけ読む。航路のある国がない地域のタブは出さない
- 選ぶとパネルと詳細ドロワーを閉じて移動する。海外の国を選んだときは、海外の国内航路のレイヤーも表示する
- `/?overseas=<国コード>` で開くと、その国へ移動してクエリを消す（一覧ページの「地図で見る」から使う）

受け入れ条件。

- 国の一覧を読み込めないときは知らせ、もう一度読み込める。日本の地域は選べる
- 経度 180 度をまたぐ国でも、世界全体にならずにその国が映る

### 7.11 MAP-11 コンテキストメニューと長押し座標取得

目的。

PC では右クリック、モバイルでは長押しで座標確認と外部地図導線を提供する。

期待動作。

- PC では contextmenu でカスタムメニューを表示する
- モバイルでは長押しでピンを置き、詳細ドロワーを開く
- 長押し時に逆ジオコーディングで住所を取得する
- ドロワーを閉じたらピンを削除する

受け入れ条件。

- 長押し中にドラッグした場合は発火しない
- 住所取得失敗時は失敗メッセージを表示する

### 7.12 MAP-12 詳細ドロワー

目的。

PC とモバイルで詳細情報を見やすく提示する。

期待動作。

- PC では左サイドから表示する
- モバイルでは 30%、80%、最小高さのスナップ挙動を持つ
- モバイルで 80% に広げているとき、ドロワー内の航路名・区間を押して地図を動かす場合は 30% へ戻す
- 航路・地点へ移動するときは、ドロワー（PC は左、モバイルは下 30%）に隠れない範囲へ収める
- ドラッグ、外側タップ、閉じるボタンに対応する
- ドロワーを閉じるとロングプレスピンと航路ハイライトも解除する

受け入れ条件。

- モバイルでスワイプに応じて高さが変わる
- リサイズ時に表示破綻しない
- 閉鎖時に残留状態が消える

### 7.13 LIST-01 航路一覧表示

目的。

一覧ページで全航路情報を表形式で閲覧できるようにする。

対象テーブル。

- 国内航路（/routeList）
- 国際航路（/internationalRouteList）
- 海外の国内航路（/overseasRouteList/<地域>。国の見出しで区切る。国は routeId の先頭 2 文字。検索中は、一致する航路のない見出しを隠す）。/overseasRouteList は地域と国の一覧だけで、表は置かない

期待動作。

- 本番ビルドでは、各テーブルの一覧用 JSON をビルド時に取得し、全行を routeList.html の静的 HTML に描画しておく（JS を実行しないクローラーにも見える。詳細は SEO-01）
- 同じデータを `<script type="application/json" id="route-list-data">` として埋め込み、ブラウザはそれを初期状態にしてハイドレーションする。このとき一覧用 JSON は取得しない
- 埋め込みデータが無い・壊れている場合（開発サーバー、`SEAROUTE_SKIP_ROUTE_DATA=1` のビルド）は、従来どおりブラウザで一覧用 JSON を fetch して描画する
- 航路名は航路詳細ページ（`/route/<routeId>/`）へのリンクにする
- note が season の行は season-row クラスを付与する
- note が suspend の行は suspend-row クラスを付与する
- URL があれば別タブで開くリンクを表示する
- 日本国内・海外国内・国際航路のページへのタブを `nav[aria-label="航路の種類"]` に出す。海外の国の見出しの id は、韓国が `korea`、ほかは `country-<国コード>`
- 前のリンク（/routeList の `#korea`・`#international` など）は、移った先のページを開く
- 表の前に、季節運航・運休の行の意味を示す凡例（`.route-legend`）を 1 か所だけ出す
- PC（640px 以上）は表で表示する。スマホ（640px 未満）は 1 行を 1 枚のカードで表示し、見出し行（thead）は視覚的に隠す。各セルは `data-label`（列名）を項目名として出し、値が「-」のセル（`data-empty="true"`）はカードでは隠す

受け入れ条件。

- 種類ごとのページに、それぞれの表が表示される
- 欠損値は - で表示する
- 本番の routeList.html のソースに航路名が含まれ、表示時に一覧用 JSON への通信が発生しない
- サーバー描画とブラウザの初回描画が一致し、ハイドレーションのエラーが出ない

### 7.14 LIST-02 一覧検索

目的。

一覧ページ上でキーワード検索を行えるようにする。

期待動作。

- 入力するたびに（検索ボタンなしで）一致する行だけを表示する。日本語入力の変換中は絞り込まず、確定時に絞り込む
- 検索語があるとき一致件数を表示する
- 一致箇所をハイライト表示する
- 一件も見つからない場合はメッセージを表示する
- 検索欄の✕ボタンで検索語、ハイライト、非表示状態を初期化する（検索語が空のときは✕を出さない）。検索・リセットボタンは廃止

受け入れ条件。

- 開いているページの表を検索できる（海外の地域ページは、その地域の全部の国）
- ハイライト解除後に元の表示に戻る

### 7.15 PWA-01 PWA 基本要件

目的。

スマートフォンでのホーム画面追加と基本的なキャッシュ利用を可能にする。

期待動作。

- manifest.json に name, short_name, display, icons が定義されている
- service-worker.js が install 時に主要静的ファイル（アイコン画像と style/empty.json）をキャッシュする
- fetch 時はネットワーク優先で取得し、失敗したときだけキャッシュから返す（詳細は docs/service-worker-guide.md）

受け入れ条件。

- 対応ブラウザでインストール可能と認識される
- キャッシュ済み対象は再訪時に利用できる

### 7.16 MAP-13 共有 URL の生成と復元

目的。

利用者が表示中の航路、港湾、座標情報を URL で共有し、受信側が同じ文脈を再現できるようにする。

対象。

- 詳細ドロワーの共有ボタン
- URL クエリ share
- routeId, sourceId, lat, lng, zoom, name

期待動作。

- 航路、港湾、座標のドロワー文脈から共有 URL を生成する
- 共有 URL コピー成功時に一時的なフィードバックを表示する
- 初期表示時に URL クエリを解析し、対象レイヤーを必要に応じて有効化してから復元処理を行う
- 復元成功時はクエリ文字列を URL から除去する

受け入れ条件。

- 航路共有 URL で該当航路ドロワーが開く
- 港湾共有 URL で該当港湾ドロワーが開く
- 座標共有 URL で座標ドロワーが開く
- 共有対象レイヤーが未表示でも復元処理が継続される

### 7.17 MAP-14 航路フィルター設定

目的。

利用者が航路の状態と航送可否を条件に表示を絞り込めるようにする。

対象。

- 状態フィルター: active, season, suspend
- 航送可否フィルター: car, bike, bicycle

期待動作。

- フィルターコントロールでチェック状態を変更できる
- チェック状態を routeFilters Cookie に保存し、再読み込み時に復元する
- 旧設定 routeFilterMode と showSuspendedRoutes が存在する場合は互換的に初期状態へ変換する
- 既定値から変更がある場合はフィルタートグルを active 表示にする

受け入れ条件。

- フィルター変更後に地図表示が即時更新される
- 再読み込み後も選択状態が維持される
- 既定値へ戻すと active 表示が解除される

### 7.18 LIST-03 一覧から地図への遷移

目的。

一覧ページから選択した航路を地図ページで即座に確認できるようにする。

対象。

- 一覧の航路名リンク
- index.html への share 付き URL

期待動作。

- 航路名セルを share=route 付き URL リンクとして出力する。URL は `buildRouteMapPath`（src/domain/route.ts）で作る相対 URL `./?share=route&routeId=<id>&sourceId=<sourceId>` とし、ホストに依存させない（ビルド時の描画とブラウザの描画を一致させるため）
- routeId と sourceId をクエリに付与して地図ページへ遷移する
- 遷移先では共有 URL 復元機能により対象航路ドロワーを表示する

受け入れ条件。

- 一覧の航路名クリックで地図ページへ遷移する
- 遷移後に対象航路の詳細ドロワーが表示される

### 7.19 SEO-01 AI・クローラー向けの公開

目的。

JS を実行しない AI クローラー・AI エージェント・検索エンジンにも航路情報を読めるようにし、AI 検索の回答に引用されやすくする（AI 検索で用が済みクリックが減る状況への対策）。

対象。

- routeList.html（静的 HTML の全航路、埋め込みデータ、構造化データ）
- route/<routeId>/（航路詳細ページ。title・description・canonical・構造化データ付きの静的 HTML。sitemap.xml にも含まれる）
- llms.txt / llms-full.txt
- 404.html
- sitemap.xml / robots.txt（main ブランチのビルドでのみ公開。sitemap.xml はプリレンダリングで生成し（`src/application/sitemap.ts`）、URL はプリレンダリングしたページと航路詳細ページ。lastmod は航路詳細の情報確認日（`lastChecked`、YYYY-MM-DD）だけに付け、トップ・一覧などには付けない。ビルド時刻を全ページに付けると検索エンジンに無視されるため。robots.txt は .cloudflare/build.sh が生成）

期待動作。

- routeList.html: 全航路の表を静的 HTML に含める（LIST-01）。`<head>` に schema.org の `ItemList` JSON-LD を入れ、各要素は `position` / `name`（事業者 航路名）/ `url`（航路詳細ページ `https://searoute.info/route/<routeId>/`）を持つ。`numberOfItems` に全航路数を入れる
- routeList.html の検索向け文言: title / description / OGP / Twitter は同じ文言で「フェリー」「旅客船」「時刻表」を含める。一覧用 JSON は容量を抑えるため url を持たず一覧に時刻表列は出ないので、時刻表は「航路名から地図の詳細を開くとリンクがある」と書き、一覧で直接開けるようには書かない。h1 は「フェリー・旅客船 航路一覧」。h1 の下に導入文（`.route-list-intro`）を置き、データがあればテーブルごとの掲載航路数を添える。`robots` は `index,follow,max-image-preview:large`。WebPage の JSON-LD にパンくず（トップ → 航路一覧）を持つ
- 公開する絶対 URL（canonical、og:url、JSON-LD、llms.txt、llms-full.txt、sitemap.xml、404 ページのリンク）は Cloudflare Pages の正規形にそろえる。Pages は `.html` 付きの URL を 308 でリダイレクトする（`/routeList.html` → `/routeList`、`/index.html` → `/`）ため、リダイレクト元を正規 URL として示さない。サイト内の相対リンクも同じ正規形（`./routeList`、`./?share=...`）にし、リダイレクトを挟まないようにする（Vite の開発サーバー・preview も `.html` なしの URL を配信できる）
- 埋め込みデータと JSON-LD は `<` を `<` にエスケープし、航路名に `</script>` が含まれても HTML が壊れないようにする
- llms.txt: サイト概要と主要ページへのリンク（public/llms.txt を手で管理）。llms-full.txt へのリンクを含める
- llms-full.txt: ビルド時に一覧用 JSON から生成する Markdown。カテゴリ（国内航路 / 国際航路 / 海外の国内航路）ごとに `- 事業者｜航路名（船名）［運航情報］: 地図URL / 公式: URL` を並べる（無い項目は省略、改行などの空白は 1 つの空白にまとめ、事業者名と航路名が両方空の行は出さない）。末尾に、最新情報は公式を優先する旨の注意書きを置く
- 404.html: 存在しない URL に HTTP 404 を返す（Cloudflare Pages は 404.html が無いと全 URL に 200 で index.html を返し、ソフト404 になる）。外部 CSS / JS に依存しない自己完結の静的ページで、`noindex`、地図と航路一覧へのリンクを持つ。sitemap.xml には含めない

設計判断。

- 生成方式はビルド時取得（SSG）とした。航路データの更新頻度が低いため。更新頻度が上がった場合は、Cloudflare Pages Functions でリクエスト時に差し込む方式へ移行できるよう、変換処理は application 層の純関数にしてある
- 生成物は searoute.info 上に置く（pmtiles.searoute.info に置くと評価が別ドメインに付くため）
- ai-catalog.json / ard.json（Agentic Resource Discovery）は作らない。エージェントが呼び出せる API や MCP サーバーを公開していないため。公開する場合は両方を置く

受け入れ条件。

- 本番の routeList.html に航路名・`id="route-list-data"`・`"ItemList"` が含まれる
- /llms-full.txt が 200 で全航路を返す
- 存在しない URL（例: /.well-known/ai-catalog.json）が 404 を返す
- sitemap.xml に 404.html が含まれない

### 7.20 OPS-01 航路データ更新とビルド

目的。

R2 の航路データが更新されたら、ビルド時に埋め込んだ一覧データも自動で更新する。また、取得に失敗した状態のまま空の一覧を公開しない。

期待動作。

- ビルド時の取得: vite.config.ts の `searoute-prerender` プラグインが `loadPrerenderRouteTables` を呼ぶ。一覧用 JSON 3 件（`ROUTE_LIST_TABLE_CONFIGS`）を、CDN キャッシュを避けるクエリ `?v=<時刻>` 付きで、1 件あたり 30 秒のタイムアウトで取得する
- 次のいずれかでビルドを失敗させる（Cloudflare Pages では前回のデプロイが残る）: 取得失敗（HTTP エラー・タイムアウト）、データが空（`航路データが空です: <URL>`）
- `SEAROUTE_SKIP_ROUTE_DATA=1` のときは取得・埋め込み・llms-full.txt の生成を行わない（E2E 用。playwright.config.ts の webServer で指定）
- 詳細ページ用データ: 上記に加えて `lightweight/routePages.json` を取得する（`SEAROUTE_ROUTE_PAGES_FILE` 指定時はそのファイルを読む。E2E は `tests/fixtures/routePages.json`）。一覧の routeId に詳細ページのレコードが無い、または routeId が重複しているとビルドを失敗させる
- routePages.json は searoute-pmtiles が既存の lightweight JSON と同じ流れで生成・アップロードし、既存の Deploy Hook が詳細ページを含めて再ビルドする
- 自動再ビルド: searoute-pmtiles の deploy-r2.yml は、`geojson/`・`details/`・`ports/` などに変更があると lightweight JSON を作り直して R2 へアップロードし、最後に Cloudflare Pages の Deploy Hook（GitHub Secret `CF_PAGES_DEPLOY_HOOK`、main ブランチ）を呼ぶ。Secret が未設定なら警告のみで失敗にしない
- develop などのプレビューは Cloudflare Access で保護されているため、外部からの確認はできない（ログインしたブラウザで確認する）

受け入れ条件。

- R2 の一覧用 JSON を更新すると、本番の routeList.html と llms-full.txt に反映される
- 一覧用 JSON が取得できない・空のとき、ビルドが失敗する

### 7.21 CONTACT-01 お問い合わせ

目的。

航路データの修正依頼や要望を、サイト内から送れるようにする。

対象ファイル。

- src/presentation/infoPages/ContactPage.tsx / contactFormBinding.ts
- src/domain/contact.ts（入力の検証。画面と Worker で共用）
- workers/contact/

期待動作。

- 種別・本文（必須、4,000 字まで）・メールアドレス（任意）・対象ページ（任意、`https://searoute.info/` で始まる URL）を `POST /api/contact` へ送る
- Worker は Origin、送信回数（1 IP あたり 60 秒に約 5 回）、本文サイズ（32 KiB まで）、入力、Turnstile を検証し、運営者へメールを送る。メールアドレスの入力があれば Reply-To にする
- 内容は保存せず、ログにも出さない
- 送信できるのは `searoute.info` とローカルだけ。ほかのホストでは正規のページを案内する

受け入れ条件。

- メール送信が受け付けられたときだけ「送信しました」と表示する
- 失敗したときは入力を残し、再送できる
- 連打しても 1 回だけ送る
- Turnstile を読み込めないときは Twitter を案内する

## 8. 状態管理

状態は Runtime（ViewModel）と Cookie 永続化に分けて管理する。

Runtime 状態（主要）。

- mapViewModel: baseMap, enabledLayers
- routeFilterViewModel: status / carriage フィルター状態
- routeListViewModel: table 読み込み状態、検索クエリ
- drawerViewModel: drawer.type, drawer.isOpen, selectedRoute, coordinate, context

Cookie で以下を保持する。

| キー | 内容 | 保持期間 |
|---|---|---|
| baseMap | ベースマップ ID | 7 日（開くたびに延長） |
| overlayLayers | 重ねて表示のレイヤー ID のカンマ区切り | 7 日（開くたびに延長） |
| currentLayer | 航路・港のレイヤー ID のカンマ区切り | 30 日（開くたびに延長） |
| mapCenter | 地図中心座標 | 30 日 |
| mapZoom | 地図ズーム値 | 30 日 |
| routeFilters | 航路フィルター状態 JSON | 365 日 |
| showSuspendedRoutes | 休止中航路表示フラグ | 365 日 |
| cookieConsent | Cookie バナーを閉じたこと（アクセス解析の同意） | 365 日 |

以前の currentMap と、currentLayer に入っていた重ねて表示のレイヤーは、最初に開いたときに baseMap・overlayLayers へ移す。

## 9. 外部依存

外部依存が失敗した場合でも、可能な範囲で画面全体の利用不能を避けることを基本方針とする。

主要依存。

- MapLibre GL JS
- Maplibre Geocoder
- 航路データの配信（`https://pmtiles.searoute.info/`）。一覧用 JSON はビルド時にも取得するため、R2 の障害はビルドの失敗になる（OPS-01）
- 空港・航空路線データの配信（`https://air-routes.searoute.info/`）。障害時は空港レイヤーだけが表示されない
- Cloudflare Pages の Deploy Hook（searoute-pmtiles からの再ビルド）
- Nominatim 検索 API
- Wikipedia API（船の画像検索）
- Google Maps URL スキーム
- Google Analytics
- Cloudflare Workers・Turnstile・Email Routing（お問い合わせ）
- 各種タイルサーバー

注意点。

- Nominatim 失敗時は検索結果や住所取得が空になる可能性がある
- タイルサーバー障害時は背景地図のみ不完全になる可能性がある
- Analytics 失敗は主要機能に影響してはならない

## 10. 非機能要件

### 10.1 可用性

- お問い合わせの送信を除き、静的ファイルのみで配信可能であること
- 外部 API の一部失敗時でも主要画面を継続利用できること

### 10.2 操作性

- PC とモバイルの双方で主要機能が使えること
- モバイルでは長押し、スワイプ、PWA 表示に対応すること

### 10.3 保守性

- レイヤー追加時は layerConfig と対応データ、描画定義の整合が取りやすいこと
- 仕様変更時に回帰テスト観点が追跡可能であること

## 11. 変更時の影響分析チェックポイント

以下の変更を行う場合は、影響範囲を必ず確認する。

### 11.1 レイヤー追加・削除

- src/config/layerConfig.ts のレイヤー定義
- src/config/routeLayers.ts の PMTiles ソース設定
- src/adapters/map/layerManager.ts の addOverLayer / removeOverLayer
- src/adapters/map/geoJsonLayerAdapter.ts（港湾）と src/adapters/map/pmtilesLayerAdapter.ts（航路）の描画定義
- Cookie 復元
- レイヤー順序
- 一覧ページへの反映有無

### 11.2 詳細ドロワー変更

- 航路クリック
- 港クリック
- 長押し座標表示
- モバイルスナップ
- ハイライト解除

### 11.3 データ形式変更

- routeId / lineId の一致判定
- 詳細 JSON マージ
- 一覧テーブル生成
- ビルド時の埋め込みデータ・JSON-LD・llms-full.txt の生成（SEO-01）。`parseRouteListSnapshot` は配列かどうかしか検証しないため、埋め込みデータの形を変える場合は検証も合わせて変え、古い形のデータで描画が壊れないことを確認する
- note に依存する描画・色・行クラス

### 11.4 地図イベント変更

- クリック解除動作
- 右クリックメニュー
- 長押しの誤発火
- moveend による状態保存

### 11.5 共有 URL とフィルター変更

- share クエリのパース仕様
- 共有対象レイヤーの事前有効化
- 復元成功時のクエリ除去
- routeFilters と旧 Cookie 値の互換読み込み
- 一覧ページの routeId/sourceId 連携

## 12. 回帰テスト項目

### 12.1 スモークテスト

1. index.html が表示される
2. 初期地図が読み込まれる
3. 国内航路が表示される
4. routeList.html が表示される
5. 日本国内・国際・海外の地域ごとの一覧にデータが入る

### 12.2 マップ機能テスト

1. ベースマップを 2 種類以上切り替え、データレイヤーが維持される
2. 港湾レイヤーを ON/OFF できる
3. 国内航路、国際航路、海外の国内航路を個別に ON/OFF できる
4. 休止中航路トグルで suspend 表示が切り替わる
5. 航路クリックで詳細ドロワーが開く
6. 港クリックで詳細ドロワーが開く
7. 航路詳細の航路リンクで該当範囲へズームする
8. 区間リンクで該当区間または routeId フォールバックへズームする
9. ハイライトが一つだけ表示される
10. 何もない場所をクリックするとハイライトが消える
11. 地名検索で地図移動できる
12. リロード後に地図位置、ズーム、表示レイヤー、ベースマップが保持される
13. 状態フィルター active/season/suspend の各切替が反映される
14. 航送可否フィルター car/bike/bicycle の各切替が反映される
15. share クエリ付き URL で対象レイヤーが自動有効化され、ドロワーが復元される

### 12.3 モバイルテスト

1. 長押しでピンと座標ドロワーが開く
2. 長押し後に住所取得中表示が出る
3. 住所取得成功時に住所へ更新される
4. ドロワーを下へスワイプして最小化できる
5. ドロワーを上へスワイプして拡張できる
6. ドロワーを閉じるとピンとハイライトが消える

### 12.4 一覧ページテスト

1. キーワード検索で一致行のみ表示される
2. 一致文字がハイライトされる
3. 該当なし時にメッセージが出る
4. リセットで全文字・表示状態・ハイライトが戻る
5. note に応じた行スタイルが保たれる
6. 航路名リンクから地図ページへ遷移し、対象航路ドロワーが表示される
7. 実データでビルドした routeList.html のソースに航路名があり、表示時に lightweight JSON への通信がなく、コンソールにハイドレーションのエラーが出ない

### 12.5 航路詳細ページテスト

1. /route/<routeId>/ が表示され、航路名・事業者・寄港地がソースに含まれる
2. 一覧の航路名から詳細ページへ遷移できる
3. 埋め込み地図が初回描画後に読み込まれ、コンソールにハイドレーションのエラーが出ない

### 12.6 AI・クローラー向け出力テスト

1. /llms.txt と /llms-full.txt が表示され、llms-full.txt に 3 カテゴリの航路が並ぶ
2. routeList.html に `ItemList` の JSON-LD がある
3. 存在しない URL が 404 を返し、404 ページから地図・一覧へ戻れる
4. sitemap.xml に 404.html が含まれない

### 12.7 PWA / キャッシュテスト

1. manifest が読み込まれる
2. service worker が登録される
3. 主要静的ファイルがキャッシュされる
4. キャッシュバージョン変更時に再配信が成立する

### 12.8 お問い合わせテスト

1. /contact から送信でき、メールが届く
2. 入力の不備が該当欄とともに案内される
3. 送信に失敗しても入力が残り、再送できる

## 13. リリース前確認観点

- ブラウザコンソールに致命的エラーがない
- 外部リンクが正しく開く
- モバイル横幅でレイアウト崩れがない
- データ欠損行で UI が壊れない
- Cookie 保存が無効でも致命的に壊れない
- キャッシュ更新で古いファイルが残留しない
- 本番ビルドのログで航路データの取得が成功している（SEO-01 / OPS-01）

## 14. 今後の運用方針

機能追加・改修時は、最低でも以下をセットで更新する。

1. 本仕様書の該当章
2. 影響した受け入れ条件
3. 回帰テスト項目
4. 必要なら README と docs/ のほかの文書（[一覧](README.md)）

改修 PR では、変更内容がどの仕様 ID に影響するかを明記することを推奨する。

例。

- 影響仕様: MAP-06, MAP-08, MAP-13
- 追加確認: 12.2-5, 12.2-7, 12.2-9, 12.2-15