# デプロイ

![デプロイの流れ](diagrams/deploy-flow.drawio.svg)

| 対象 | きっかけ | 反映先 |
|---|---|---|
| サイト（Worker） | `main` への push | https://searoute.info/ |
| サイト（Worker） | `main` 以外への push | プレビュー `<ブランチ名>-searoute-site.yykuso.workers.dev`（Cloudflare Access で保護） |
| お問い合わせ（Worker） | `main` への push で監視パスに変更があるとき | `searoute.info/api/contact` |
| 航路データ（R2） | searoute-pmtiles の `main` への push | https://pmtiles.searoute.info/ と、サイトの再ビルド |

`main` へのマージには PR と、CI（[ci.yml](../.github/workflows/ci.yml)）の `check` の成功が必要です。

## サイト（Cloudflare Workers）

Worker `searoute-site` の Static Assets で配信します。静的ファイルだけで、コードは動かしません。設定は [workers/site/wrangler.jsonc](../workers/site/wrangler.jsonc) にあります。

Workers Builds で `.cloudflare/build.sh` が次の順に実行し、`deploy/` を公開します。

1. ビルド番号（コミット SHA の先頭 7 桁）を `VITE_BUILD_NUMBER` に設定する
2. `npm ci` と `npm run build` を実行し、`dist/` を `deploy/` に移し、転送の設定（[_redirects](../workers/site/_redirects)）を加える。ビルド中に R2 から航路データを取得して全ページを静的生成する。**取得に失敗するとビルドも失敗し、前回のデプロイが残る**
3. `deploy/style` の JSON と `deploy/manifest.json` を最小化する
4. `deploy/css` の CSS を esbuild で最小化する
5. `main` では `robots.txt` を生成する。`main` 以外では `sitemap.xml` を削除する

### Workers Builds の設定

| 項目 | 値 |
|---|---|
| 本番ブランチ | `main` |
| ビルドコマンド | `bash .cloudflare/build.sh` |
| デプロイコマンド | `npx wrangler deploy -c workers/site/wrangler.jsonc` |
| プレビューコマンド | `npx wrangler preview -c workers/site/wrangler.jsonc` |
| Deploy Hook | `searoute-pmtiles`（`main` をビルドする） |

### ドメイン

`searoute.info` は、`searoute-site` の Custom Domain（対象は「本番」）です。DNS レコードは Cloudflare が管理します。設定はダッシュボードの「ドメイン」にあり、wrangler.jsonc には書いていません。

- `searoute.info/api/contact` はお問い合わせの Worker のルートで、Custom Domain より優先される
- **対象を「本番とプレビュー」にしない。** `*.searoute.info` がまとめて `searoute-site` に向き、`pmtiles.searoute.info` までログイン画面になって、本番の地図から航路が消える（2026-12-26 に確認）

### プレビュー

- `develop` は https://develop.searoute.info/ からも開ける。DNS（A `develop` → 192.0.2.1、プロキシ有効）とリダイレクト ルール `develop to preview` で、`develop-searoute-site.yykuso.workers.dev` へ 302 で転送する
- Cloudflare Access の「プレビューのみ」の保護をかける。「すべての Traffic」にすると、本番の searoute.info にもログインが必要になる
- R2 バケットの CORS で `https://*.yykuso.workers.dev` を許可する（許可しないと航路データを読めない）

### 環境変数

Workers Builds の「変数とシークレット」に、シークレットとして設定します。**本番、プレビューのベース、作成済みの各プレビューは別々の設定です。** ベースの値は、プレビューを新しく作るときにだけコピーされます。ローカルでは `.env.local` に書きます。

| 変数 | 用途 |
|---|---|
| `VITE_ARCGIS_API_KEY` | Esri World Imagery（ArcGIS Location Platform。リファラー制限をかけて発行する） |
| `VITE_THUNDERFOREST_API_KEY` | Thunderforest Transport |

キーはビルド後の JS に入り、ブラウザから見えます。環境変数にするのは、リポジトリに載せないためと差し替えを楽にするためです。

ビルド時だけ使う変数もあります。

| 変数 | 用途 |
|---|---|
| `SEAROUTE_SKIP_ROUTE_DATA=1` | 航路データの取得と埋め込みを省く（E2E 用） |
| `SEAROUTE_ROUTE_PAGES_FILE` | 航路詳細ページのデータをローカルのファイルに差し替える |

### 以前の Pages プロジェクト

2026-12-26 に、Pages から Workers へ切り替えました（[#156](https://github.com/yykuso/searoute/issues/156)）。Pages のプロジェクト `searoute` は、戻せるようにしばらく残します。航路データの更新では再ビルドされません。

Pages へ戻す手順:

1. Pages の `main` を再ビルドして、航路データを最新にする
2. `searoute-site` の「ドメイン」から `searoute.info` を外す
3. Pages のカスタムドメインに `searoute.info` を追加する。DNS は `searoute.pages.dev` への CNAME（プロキシ有効）になる

## お問い合わせの Worker

Workers Builds が `main` から `npx wrangler deploy -c workers/contact/wrangler.jsonc` を実行します。プレビュービルドは無効です。

- 監視パス: `workers/contact/*`、`src/domain/contact.ts`、`package.json`、`package-lock.json`
- ルート・制限値・binding は [wrangler.jsonc](../workers/contact/wrangler.jsonc) で管理する
- プレビューのサイトからは送信できない（画面の確認だけ）

| Secret | 内容 |
|---|---|
| `TURNSTILE_SECRET` | Turnstile のシークレットキー |
| `CONTACT_TO` | 受信先。Email Routing で検証済みのアドレス |

Secret は Cloudflare にだけ登録します。未登録だとデプロイが失敗します。Turnstile のサイトキーは公開してよい値で、[contactForm.ts](../src/config/contactForm.ts) にあります。

## メール

送信には、`searoute.info` で Email Routing を有効にしておく必要があります。DMARC を設定しているため、別のメールサービスから `@searoute.info` で送ると、迷惑メールとして扱われることがあります。

## 航路データ（searoute-pmtiles）

`deploy-r2.yml` が、変更のあった PMTiles・詳細 JSON・軽量 JSON を作って R2 へアップロードします。軽量 JSON を作り直したときは、`searoute-site` の Deploy Hook でサイトを再ビルドします。URL は searoute-pmtiles の GitHub Secret `CF_PAGES_DEPLOY_HOOK` にあります（名前は Pages の頃のまま）。
