# 地図ドロワーの内容を増やす 実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 航路ドロワーに乗船時間・運航状況バッジ・Wikipedia・詳細ページリンクを、港ドロワーに発着航路・行き先・乗り場案内・港ページリンクを出す。Wikipedia 画像は登録済み記事の1つ目から取る。

**Architecture:** 航路は既存の `details/<layer>/<id>.json` を表示に回すだけ。港は searoute-pmtiles の生成スクリプトで `lightweight/portData.geojson` に項目を足し、searoute は起動時にキャッシュ済みの portData から portId で引く（MapLibre のクリック時 properties は入れ子が文字列化されるため使わない）。

**Tech Stack:** searoute: TypeScript / React / Vitest。searoute-pmtiles: Node ESM / node:test。

**Spec:** `docs/superpowers/specs/2026-12-01-drawer-enrich-design.md`

## Global Constraints
- 情報確認日（lastChecked）はドロワーに出さない。
- 元データは手で増やさない（生成スクリプトの出力だけ変える）。ports.geojson の source 等には触れない。
- Wikipedia 画像は `details.wikipedia[0]` のみ。検索 API（list=search）は使わない。画像なし・wikipedia なしなら画像を出さない。
- 新しい portData 項目が無い古いデータでも、港ドロワーは今と同じ表示（Googleマップ・info）で壊れない。
- searoute の vitest は大文字 `C:\` のパスから起動する。
- PR：pmtiles 側を先にマージ（`--merge`）。searoute は feature ブランチ → develop。

## Review Focus
- 港に航路が0本／placeId なし（海外・未分類）→ 航路・行き先・港ページリンクの欄を出さない。
- `wikipedia` が空配列・1つ目に画像なし → 画像欄は空、例外を出さない。
- 期間限定航路（seaRoute_limited）→ 詳細ページリンクを出さない（詳細ページが無い）。港ドロワーの一覧から押すと `geojson_limited_sea_route` で openRoute。
- 港ドロワー表示中に別の港をクリック → 先の非同期結果で上書きしない（既存 `updateDrawerBody` の差し替え検知を使う）。
- 行き先の地名が同じ地名（自分）のときは出さない。重複する行き先は1つにまとめる。

---

## Part 1: searoute-pmtiles（ブランチ `feature/port-data-drawer`）

### Task 1: portData に地名・案内・発着航路を載せる

**Files:**
- Modify: `scripts/generate-lightweight-json.mjs`（`buildPortData`・`generatePortData`・`main`）
- Test: `scripts/generate-lightweight-json.test.mjs`

**Interfaces:**
- Produces: `buildPortData(portsGeojson, { datasets = [], places = [], pagePlaceIds = new Set() } = {})` が返す
  ```
  { type: "FeatureCollection", name: "portData",
    places: { [placeId]: { name: string, hasPage?: true } },   // routes の行き先・自分の地名で参照されるものだけ
    features: [{ properties: {
        portId, portName,
        placeId?,                     // ports.geojson にあれば
        guide?,                       // あれば
        routes?: [{ routeId: string, layer: string, routeName?: string, dests: string[] /* 行き先 placeId、自地名を除く・重複なし */ }]
    }, geometry }] }
  ```
- `datasets` は `generateDataset` の戻り（全4レイヤー、seaRoute_limited を含む）。`status: "closed"` と portIds なしの航路は除く。routes の並びは routeId 昇順（既存 `compareRouteId`）。
- `pagePlaceIds` は `buildPortPages(...).places` のうち `hasPage` の placeId。

- [ ] **Step 1: 失敗するテストを書く**
  - 既存テスト「portId・portName・座標だけを残し…」は引数なし呼び出しで同じ出力＋`places: {}` になるよう期待値を更新。
  - 新規 `buildPortData: placeId・guide・発着航路と行き先、places を載せる`：乗り場 JP01(a, guide あり)/JP02(b)/JP04(a)、航路 1=[JP01,JP02]（routeName "A～B"）, 2=[JP04,JP02]（layer seaRoute_limited）, 3=[JP01,JP02] status closed、pagePlaceIds={a}。期待：
    - JP01.routes = `[{ routeId: "1", layer: "seaRoute", routeName: "A～B", dests: ["b"] }]`、JP01.guide あり、placeId "a"
    - JP04.routes = `[{ routeId: "2", layer: "seaRoute_limited", dests: ["b"] }]`（routeName なしならキーを出さない）
    - JP02.routes の dests = `["a"]`（2本とも）
    - `places` = `{ a: { name: "A", hasPage: true }, b: { name: "B" } }`
  - 新規：placeId のない乗り場は placeId・routes の行き先に出ない（routes 自体は持つ）。

- [ ] **Step 2: 失敗を確認** — `node --test scripts/generate-lightweight-json.test.mjs` で新テストが FAIL。

- [ ] **Step 3: 実装** — `buildPortData` を上記シグネチャに。`main` は `generatePortPages` の結果から `pagePlaceIds` を作り、places.json と全 `loaded` を渡して `generatePortData` を呼ぶ順に変える（routes は全レイヤー、ページ判定は既存の ROUTE_PAGE_LAYERS のまま）。

- [ ] **Step 4: テスト通過を確認** — 同コマンドで全 PASS。

- [ ] **Step 5: 生成して確認** — `node scripts/generate-lightweight-json.mjs`。`lightweight/portData.geojson` が gzip 約50KB前後、稚内（JP01001）に routes と places が入っていること。

- [ ] **Step 6: コミット・PR** — 生成物も含めてコミット、PR 作成。マージはユーザー確認後（`--merge`）。

---

## Part 2: searoute（ブランチ `feature/drawer-enrich`）

### Task 2: 型と Wikipedia 画像の取り方を変える

**Files:**
- Modify: `src/domain/seaRoute.ts`（`RouteDetails`・`PortProperties`）
- Modify: `src/application/ports.ts`（`ImageSearchPort`）
- Modify: `src/adapters/data/wikipediaImageAdapter.ts`
- Modify: `src/application/useCases/drawerUseCases.ts`（`loadShipImage`）
- Test: `tests/adapters/data/wikipediaImageAdapter.test.ts`, `tests/application/useCases/drawerUseCases.test.ts`

**Interfaces:**
- `RouteDetails` に `durationInfo?: string; wikipedia?: WikipediaLink[]; note?: string;`（`WikipediaLink` は `domain/routePage.ts` から）
- `PortProperties` に `placeId?: string; guide?: string; routes?: PortRoute[]`、`export interface PortRoute { routeId: string; layer: string; routeName?: string; dests: string[] }`
- `PortCollection`（portData 全体）に `places?: Record<string, { name: string; hasPage?: boolean }>`。`PortRepository.getPorts()` の戻り型をこれに。
- `ImageSearchPort.findRouteImage(links: WikipediaLink[] | undefined): Promise<ShipImage | null>`（`findShipImage` は削除）
- `wikipediaImageAdapter`: `fetchWikipediaPageImage(title: string): Promise<ShipImage | null>` — pageimages → imageinfo の2段（検索段を削除）。`fetchWikipediaImage` は削除。

- [ ] **Step 1: 失敗するテスト**
  - `findRouteImage`：`[{title:'東海汽船',...},{title:'大島',...}]` → fetch 1回目の URL に `titles=東海汽船`（エンコード済み）と `prop=pageimages`、`list=search` を含まない。結果 `title: '東海汽船'`＋クレジット。
  - 1つ目に thumbnail なし → `null`、2つ目は取りに行かない（fetch 呼び出し1回）。
  - `undefined`・`[]` → `null`、fetch 呼ばない。
  - drawerUseCases：航路クリックで `imageSearch.findRouteImage` が `details.wikipedia` で呼ばれる（既存テストの mock 名を置換）。
- [ ] **Step 2:** `npx vitest run tests/adapters/data/wikipediaImageAdapter.test.ts tests/application/useCases/drawerUseCases.test.ts` で FAIL を確認。
- [ ] **Step 3:** 実装。
- [ ] **Step 4:** 同コマンド PASS、`npm run typecheck` 通過。
- [ ] **Step 5:** コミット。

### Task 3: 航路ドロワーに乗船時間・バッジ・Wikipedia・詳細ページリンク

**Files:**
- Modify: `src/presentation/map/DrawerBody.tsx`（`SeaRouteDrawerBody`）
- Test: `tests/presentation/map/detailDrawer.test.tsx`

**Interfaces:**
- Consumes: Task 2 の `RouteDetails`。`splitDurationInfo`・`buildRouteDetailPath`・`ROUTE_PAGE_LAYERS`（`domain/routePage.ts`）、`getRouteInfoFromNote`（`domain/route.ts`）。
- 詳細ページの有無：`sourceId` が `ROUTE_PAGE_LAYERS` のいずれかの `sourceId` に一致するときだけ `/route/<routeId>/` リンク。

並び（既存 `DrawerSection` 形式）：AccentBar → 運航状況バッジ（note があるとき、AccentBar の下に1行）→ 航路 → 選択部分 → 運航頻度 → **乗船時間**（行ごと）→ 航送 → 情報 → 船舶 → リンク（時刻表 ＋ **詳細ページ「航路の詳細ページ」**）→ **Wikipedia**（記事ごとのリンク、`fab fa-wikipedia-w`）→ 画像。note は `details.note || properties.note`。

- [ ] **Step 1: 失敗するテスト**（`SeaRouteDrawerBody` describe に追加）
  - durationInfo「稚内～香深 約1時間55分、稚内～鴛泊 約1時間40分」→ 2行で表示。
  - note season → 「季節運航」等 `getRouteInfoFromNote('season')` の文言が出る。
  - wikipedia 2件 → 2つのリンク（href 一致、`target="_blank"`）。
  - sourceId `geojson_sea_route`, routeId 10101 → `a[href="/route/10101/"]` がある。`geojson_limited_sea_route` では無い。
  - lastChecked を渡しても表示されない。
- [ ] **Step 2:** `npx vitest run tests/presentation/map/detailDrawer.test.tsx` FAIL。
- [ ] **Step 3:** 実装。
- [ ] **Step 4:** PASS。
- [ ] **Step 5:** コミット。

### Task 4: 港ドロワーに発着航路・行き先・案内・港ページリンク

**Files:**
- Modify: `src/application/viewModels/drawerViewModel.ts`（`DrawerBody` の port 種別）
- Modify: `src/application/useCases/drawerUseCases.ts`（`selectPort`・`restoreFromUrl` の port・`showPort`）
- Modify: `src/presentation/map/DrawerBody.tsx`（`PortDrawerBody`）
- Test: `tests/application/useCases/drawerUseCases.test.ts`, `tests/presentation/map/detailDrawer.test.tsx`

**Interfaces:**
- Consumes: Task 1 の portData 形、Task 2 の `PortRoute`・`PortCollection`。
- `DrawerBody` port 種別：`{ kind: 'port'; properties: PortProperties; googleMapsUrl: string; routes: PortDrawerRoute[]; destinations: PortDrawerPlace[]; portPagePath: string | null; guide?: string }`
  - `PortDrawerRoute = { routeId: string; sourceId: string; routeName: string }`（routeName 無ければ routeId）
  - `PortDrawerPlace = { placeId: string; name: string; href: string | null }`（hasPage のとき `buildPortPagePath(placeId)`）
- 組み立ては純関数 `buildPortDrawerInfo(portId: string | undefined, data: PortCollection | null): Pick<…, 'routes'|'destinations'|'portPagePath'|'guide'>` を `src/application/portDrawerInfo.ts` に。layer→sourceId は `ROUTE_LAYER_CONFIGS` の `sourceLayer` 逆引き（未知 layer の航路は除く）。行き先は全 routes の dests を出現順・重複なし・自地名除外、名前は `data.places`、名前が無い placeId は除く。
- `selectPort` は async にし、`ports.getPorts()`（キャッシュ済み）から `portId` で feature を引いて body を作る。portData に項目が無ければ空配列・null。
- 航路を押す：`executeDrawerAction('open-route', { routeId, sourceId })`。`mapServices.ts`（または既存の action 登録箇所）で `registerDrawerAction('open-route', p => drawer.openRoute(p.routeId, p.sourceId))`。

PortDrawerBody の並び：AccentBar → 乗り場案内（guide）→ **発着航路**（ボタン一覧）→ **行ける場所**（リンク or テキスト）→ 地図（Googleマップ ＋ 港ページ「{地名}の航路・乗り場」）→ 情報（既存 info）。

- [ ] **Step 1: 失敗するテスト**
  - `buildPortDrawerInfo`（新規 `tests/application/portDrawerInfo.test.ts`）：Task 1 と同じ形のデータで routes・destinations（href あり／なし）・portPagePath・guide。portId 不明・data null → 空。未知 layer 除外。自地名除外・重複除外。
  - drawerUseCases：港クリックで `ports.getPorts` の該当 feature から routes が body に入る。
  - PortDrawerBody：航路ボタン押下で `open-route` アクションが routeId・sourceId 付きで実行。routes 空なら「発着航路」欄なし。
- [ ] **Step 2:** 対象テストを `npx vitest run …` で FAIL 確認。
- [ ] **Step 3:** 実装。
- [ ] **Step 4:** `npm test`・`npm run typecheck`・`npm run lint` すべて通過。
- [ ] **Step 5:** コミット。

### Task 5: 実データで確認して PR

- [ ] pmtiles PR マージ・配信反映後に `npm run dev`（大文字 `C:\` から。開発サーバーは pmtiles.searoute.info をプロキシするので、反映前は港の新項目が出ない＝後方互換の確認になる）。
- [ ] 稚内港：発着航路・行き先・港ページリンク、航路ボタンで航路ドロワーへ。利尻礼文航路：乗船時間・季節運航バッジ・Wikipedia・詳細ページリンク・ハートランドフェリー記事の画像（なければ無表示）。期間限定航路：詳細ページリンクなし。
- [ ] 共有 URL（港・航路）の復元が今どおり動く。
- [ ] PR 作成（develop 向け）。
