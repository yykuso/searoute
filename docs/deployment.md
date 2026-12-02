# デプロイ

![デプロイの流れ](diagrams/deploy-flow.drawio.svg)

| 対象 | きっかけ | 反映先 |
|---|---|---|
| サイト（Pages） | `main` への push | https://searoute.info/ |
| サイト（Pages） | `main` 以外への push | プレビュー `*.searoute.pages.dev`（Cloudflare Access で保護） |
| お問い合わせ（Worker） | `main` への push で監視パスに変更があるとき | `searoute.info/api/contact` |
| 航路データ（R2） | searoute-pmtiles の `main` への push | https://pmtiles.searoute.info/ と、サイトの再ビルド |

`main` へのマージには PR と、CI（[ci.yml](../.github/workflows/ci.yml)）の `check` の成功が必要です。

## サイト（Cloudflare Pages）

`.cloudflare/build.sh` が次の順に実行し、`deploy/` を公開します。

1. ビルド番号（コミット SHA の先頭 7 桁）を `VITE_BUILD_NUMBER` に設定する
2. `npm ci` と `npm run build` を実行し、`dist/` を `deploy/` に移す。ビルド中に R2 から航路データを取得して全ページを静的生成する。**取得に失敗するとビルドも失敗し、前回のデプロイが残る**
3. `deploy/style` の JSON と `deploy/manifest.json` を最小化する
4. `deploy/css` の CSS を esbuild で最小化する
5. `main` では `robots.txt` を生成する。`main` 以外では `sitemap.xml` を削除する

### 環境変数

Pages の環境変数（本番・プレビューの両方）に設定します。ローカルでは `.env.local` に書きます。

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

`deploy-r2.yml` が、変更のあった PMTiles・詳細 JSON・軽量 JSON を作って R2 へアップロードします。軽量 JSON を作り直したときは、Deploy Hook でサイトを再ビルドします。
