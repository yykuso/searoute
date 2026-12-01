# 地図ドロワーの内容を増やす（航路・港）

## 意図
- 地図本体で完結させたい。詳細ページ（/route/, /port/）は主に LLM・検索向け。
- 詳細ページ側で充実したデータ（乗船時間・Wikipedia・発着航路など）を、地図のドロワーでも見られるようにする。
- ドロワーが縦に長くなるのは構わない。

## 非ゴール
- 情報確認日（lastChecked）はドロワーに出さない。
- データの二重管理はしない。元データは searoute-pmtiles の `details/*.json`・`ports/` のみで、配信用 JSON は生成スクリプトで作る。

## 方針（検討した案）
- 案1 詳細ページへの入口として要点だけ足す ／ 案2 詳細ページ相当を全部出す → **案2 を採用**（地図で完結させたいため）。
- 港データの取り方：A `portData.geojson` に項目を足す（起動時に読むデータが少し増える。クリック時の通信なし）／ B `portPages.json`（約345KB）を地図でも読む → **A を採用**（軽い）。

## 航路ドロワー（searoute のみ、データ変更なし）
`details/<layer>/<routeId>.json` に既にある項目を表示に足す。
- 季節運航／休止のバッジ（`note`、表記は `getRouteInfoFromNote`）
- 乗船時間（`durationInfo`、`splitDurationInfo` で行ごとに）
- Wikipedia の関連記事リンク（`wikipedia[]`）
- 航路詳細ページ `/route/<routeId>/` へのリンク（詳細ページのあるレイヤーだけ）
- `RouteDetails` 型に `durationInfo`・`wikipedia`・`note` を足す。

### Wikipedia 画像
- 全文検索（事業者名＋船名）をやめる。
- `details.wikipedia` の **1つ目の記事** の pageimage だけを使う。画像がなければ表示しない。
- `wikipedia` が無い航路は画像なし。島の記事が1つ目なら島の写真になるが、それで良い。
- 作者・ライセンス表記は今と同じ。

## 港ドロワー
### searoute-pmtiles（生成スクリプト）
`buildPortData` が出す各フィーチャーに足す：
- `placeId`・地名（places.json の name）・港ページの有無
- `guide`（乗り場の案内。あれば）
- この乗り場を発着する航路（routeId と layer）

（決定）各乗り場の `routes` に routeId・layer・routeName・行き先の placeId を持たせ、地名は FeatureCollection 直下の `places`（placeId → 名前・ページ有無）にまとめる。試算で portData は gzip 約23KB → 約51KB。期間限定航路も名前が引ける。

### searoute（表示）
- 乗り場の案内（guide）
- 発着する航路の一覧。押すとその航路へ移動してドロワーを開く（既存の `openRoute`）
- 行ける場所（行き先の地名）
- 港ページ `/port/<placeId>/` へのリンク（ページがある地名だけ）
- Googleマップで開く（既存）

## 実装者に任せること
- ドロワー内の並び順・アイコン・色（既存の `DrawerSection` の形に合わせる）
- portData の項目名と、行き先の組み立て方の細部
- pmtiles 側の PR を先にマージし、searoute 側は新しい項目が無くても壊れないようにする
