# デプロイ

![デプロイの流れ](diagrams/deploy-flow.drawio.svg)

| 対象 | きっかけ | 反映先 |
|---|---|---|
| サイトとお問い合わせの受付（Worker） | `main` への push | https://searoute.info/ |
| 同上 | `develop` への push | プレビュー https://develop.searoute.info/ （Cloudflare Access で保護） |
| 航路データ（R2） | searoute-pmtiles の `main` への push | https://pmtiles.searoute.info/ と、サイトの再ビルド |

`main` へのマージには PR と、CI（[ci.yml](../.github/workflows/ci.yml)）の `check` の成功が必要です。

## サイト（Cloudflare Workers）

Worker `searoute-site` の Static Assets で配信します。コードが動くのは `/api/contact`（お問い合わせの受付）だけです。設定は [workers/site/wrangler.jsonc](../workers/site/wrangler.jsonc) にあります。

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
| ビルドコマンド（本番） | `bash .cloudflare/build.sh` |
| デプロイコマンド（本番） | `npx wrangler deploy -c workers/site/wrangler.jsonc` |
| ビルドコマンド（プレビュー） | `[ "$WORKERS_CI_BRANCH" != develop ] \|\| bash .cloudflare/build.sh` |
| プレビューコマンド | `[ "$WORKERS_CI_BRANCH" != develop ] \|\| npx wrangler preview -c workers/site/wrangler.jsonc` |
| Deploy Hook | `searoute-pmtiles`（`main` をビルドする） |

Workers Builds にはブランチを名前で絞る設定がないので、プレビュー用のコマンドで `develop` 以外を何もせずに終わらせます。ほかのブランチでもビルドは起動しますが、すぐに成功で終わり、プレビューは作られません。

### ドメイン

`searoute.info` は、`searoute-site` の Custom Domain（対象は「本番」）です。DNS レコードは Cloudflare が管理します。設定はダッシュボードの「ドメイン」にあり、wrangler.jsonc には書いていません。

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

2026-12-26 に、Pages から Workers へ切り替えました（[#156](https://github.com/yykuso/searoute/issues/156)）。Pages のプロジェクト `searoute` は、戻せるようにしばらく残します。自動ビルドは本番・プレビューとも止めてあり、push や航路データの更新では再ビルドされません。

Pages へ戻す手順:

1. Pages の「ブランチ コントロール」で本番の自動デプロイを有効に戻し、`main` をビルドして最新にする
2. `searoute-site` の「ドメイン」から `searoute.info` を外す
3. Pages のカスタムドメインに `searoute.info` を追加する。DNS は `searoute.pages.dev` への CNAME（プロキシ有効）になる
4. `searoute-site` の「ドメイン」で、ルート `searoute.info/api/contact` を追加する（Pages では受付が動かないため）

## お問い合わせの受付

`searoute-site` のコード（[workers/site/src](../workers/site/src/index.ts)）が `/api/contact` で受け付けます。変数・制限値・binding は [wrangler.jsonc](../workers/site/wrangler.jsonc) で管理します。

プレビューには変数・Secret・binding を渡さないので、送信できません（画面の確認だけ）。

| Secret | 内容 |
|---|---|
| `TURNSTILE_SECRET` | Turnstile のシークレットキー |
| `CONTACT_TO` | 受信先。Email Routing で検証済みのアドレス |

Secret は、`searoute-site` の「設定」→「ランタイム変数とシークレット」の「プロダクション」にだけ登録します。未登録だとデプロイが失敗します。Turnstile のサイトキーは公開してよい値で、[contactForm.ts](../src/config/contactForm.ts) にあります。

2026-12-26 までは、別の Worker `searoute-contact` が受け付けていました。

## メール

送信には、`searoute.info` で Email Routing を有効にしておく必要があります。DMARC を設定しているため、別のメールサービスから `@searoute.info` で送ると、迷惑メールとして扱われることがあります。

## 航路データ（searoute-pmtiles）

`deploy-r2.yml` が、変更のあった PMTiles・詳細 JSON・軽量 JSON を作って R2 へアップロードします。軽量 JSON を作り直したときは、`searoute-site` の Deploy Hook でサイトを再ビルドします。URL は searoute-pmtiles の GitHub Secret `CF_PAGES_DEPLOY_HOOK` にあります（名前は Pages の頃のまま）。
