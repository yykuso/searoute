# おでかけ航路マップ

日本全国の旅客船・フェリー航路を地図や一覧から探せる Web アプリです。時刻表や公式サイトへのリンクもあり、旅行計画に使えます。

**https://searoute.info/**

## できること

- 国内航路・国際航路・海外の国内航路を地図で探す
- 航路一覧をキーワードで検索する
- 航路ごと・港ごとのページで、運航情報・行き先・公式サイトを調べる
- 背景地図を切り替える（OpenStreetMap、衛星画像、国土地理院など）
- スマートフォンのホーム画面に追加して使う（PWA）

## 構成

![システム構成図](docs/diagrams/system-overview.drawio.svg)

| 分類 | 使っているもの |
|---|---|
| 画面 | React 19 + TypeScript（strict）、Vite 8、Tailwind CSS 4 |
| 地図 | MapLibre GL JS、MapLibre Geocoder、PMTiles |
| 配信 | Cloudflare Pages（サイト）、R2（航路データ）、Workers（お問い合わせ） |
| テスト | Vitest + React Testing Library、Playwright |
| 静的解析 | ESLint + eslint-plugin-boundaries（レイヤーの依存ルール） |

各ライブラリの版は [package.json](package.json)、設計の詳細は [docs/architecture.md](docs/architecture.md) を見てください。

## 開発

```bash
npm install        # 依存パッケージのインストール
npm run dev        # 開発サーバー（http://127.0.0.1:5173/）
npm run build      # 型チェック + 本番ビルド（dist/）
npm run preview    # ビルド成果物の確認（http://localhost:4173/）
npm run typecheck  # 型チェックのみ
npm run lint       # ESLint（レイヤー境界の検査を含む）
npm test           # 単体テスト
npm run test:e2e   # E2E テスト（ビルドしてから実行）
```

- 開発サーバーのポートは固定です。使用中なら起動しません。Cloudflare Quick Tunnel（`*.trycloudflare.com`）経由でも開けます。
- 航路データの配信元は本番のオリジンにだけ CORS を許可しているため、開発サーバーは `/__route-data` のプロキシを経由します。ビルド・プレビュー・テストでは本番の URL を直接使います。
- **Windows**: `npm test` は大文字のドライブ名（`C:\`）で始まるフォルダーから実行してください。`c:\` だと Vitest がモジュールを二重に読み込み、全テストが失敗します。
- 地図タイルの API キーは `.env.local` に書きます（無くても、そのタイルが表示されないだけです）。変数は [docs/deployment.md](docs/deployment.md#環境変数) にあります。

### お問い合わせフォームを動かす

1. `workers/contact/.dev.vars.example` を `.dev.vars` にコピーする
2. `npm run dev` と `npm run dev:contact` を起動する
3. http://127.0.0.1:5173/contact を開く（`localhost` では送信できません）

メールは送られず、内容が `workers/contact/.wrangler/` に保存されます。

## フォルダー構成

```
searoute/
├── pages/            # 各ページの HTML の雛形（head のメタ情報を含む）
├── public/           # そのまま配信するファイル（画像・地図スタイル・Service Worker など）
├── src/              # アプリ本体（層の説明は docs/architecture.md）
├── workers/contact/  # お問い合わせの受付（Cloudflare Workers）
├── tests/            # Vitest / Playwright
├── sprite-src/       # 地図アイコンの元の SVG（配信しない）
├── docs/             # ドキュメント
└── .cloudflare/      # Cloudflare Pages のビルドスクリプト
```

## ドキュメント

[docs/README.md](docs/README.md) に一覧があります。

| 知りたいこと | 文書 |
|---|---|
| 全体の構成・設計 | [architecture.md](docs/architecture.md) |
| デプロイ・環境変数・Secret | [deployment.md](docs/deployment.md) |
| 画面の仕様・回帰テストの観点 | [searoute-spec.md](docs/searoute-spec.md) |

## データとライセンス

- コード: [MIT License](LICENSE)
- 航路・港データ: 自作（一部は OpenStreetMap をもとに作成）。[searoute-pmtiles](https://github.com/yykuso/searoute-pmtiles) で管理し、ODbL で公開
- 背景地図・画像・アイコンなど: [データ・ライセンス](https://searoute.info/data) を参照

## 作者

[@yy_kuso](https://x.com/yy_kuso)

お問い合わせ: https://searoute.info/contact
