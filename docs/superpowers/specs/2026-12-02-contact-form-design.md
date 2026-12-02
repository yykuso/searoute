# お問い合わせフォームの自前化

## 意図
- お問い合わせフォームを Google フォームから切り離し、サイト内で完結させる。
- 受信メールが Gmail に届くことは問題にしない。

## ゴール
- `/contact` から問い合わせを送れ、運営者にメールで届く。
- メール送信が受け付けられたときだけ「送信しました」と表示する。失敗時は入力を残し、再送できる。
- Workers の無料プランで動く。

## 非ゴール・制約
- 問い合わせを保存しない（D1 は使わない）。送信者への自動返信・添付ファイルはなし。
- 受信箱への到達は保証しない。`send()` の成功は Cloudflare が受け付けたことまでを示す。
- リポジトリは公開。受信先アドレス・シークレット・アカウント ID をコードや文書に書かない。
- 既存の Pages の構成は変えない。地図画面も変えない。
- 広告の文言は入れない。Twitter は「Twitter」と書く。

## 検討した案
- **A 専用 Worker（採用）**：メール送信・Rate Limiting の binding が使え、サイト本体に影響しない。同一オリジンなので CORS 不要。
- B Pages Functions：本体と同じデプロイで済むが、上の 2 つの binding が使えない。
- C サイト全体を Workers Static Assets へ移行：フォームのためだけには範囲が大きい。
- 自宅サーバー・VPS：更新や監視が要る。目的は Google フォームからの脱却なので不要。

## 画面 `/contact`
```
種別 *      [データの追加・修正 ▼]（ご要望／その他）
本文 *      [                    ]
メール      [ 返信が必要な場合のみ ]
対象ページ  [ URL・任意          ]
            [Turnstile]
            プライバシーポリシーをご確認ください
            [送信する]
```
- InfoPageLayout を使い、プリレンダリング・sitemap・canonical・パンくず・Cookie バナー・解析は既存の案内ページと同じにする。
- 送信中はボタンを無効にする。結果はスクリーンリーダーにも伝える。
- 失敗後は Turnstile をリセットする（トークンは 5 分・1 回限り）。
- 通信が切れた後の再送で 2 通届くことは許容する。
- JavaScript 無効・Turnstile の読み込み失敗時は、Twitter（@yy_kuso）を案内する。
- `searoute.info` 以外（プレビュー・`searoute.pages.dev`）では送信できない。正規の `/contact` へのリンクを出す。ローカル開発は例外。
- Turnstile のスクリプトは `/contact` だけで読み込む。

## Worker `workers/contact/`
- ルートは `searoute.info/api/contact`。`workers_dev` とプレビュー URL は無効。
- `POST`・JSON だけを受け付け、次の順に処理する。

| 順 | 処理 | 失敗時 |
|---|---|---|
| 1 | メソッド・Content-Type・Origin（`https://searoute.info`） | 405 / 415 / 403 |
| 2 | Rate Limiting：`CF-Connecting-IP` ごとに 60 秒 5 回（拠点ごとの概算） | 429 |
| 3 | 本文サイズ（32 KiB まで。読みながら打ち切る）と入力の検証 | 413 / 400 |
| 4 | ハニーポットに入力があれば、送らずに成功を返す | 200 |
| 5 | Turnstile の Siteverify。`success`・hostname・action（`contact`）を確認 | 400、通信失敗は 503 |
| 6 | `await env.EMAIL.send()` | 502 |
| 7 | 成功 | 200 |

- 上限：本文 4,000 字、メール 254 字、URL 2,048 字。URL は `https://searoute.info/` で始まるものだけ。種別は固定値。
- メールはテキストのみ。件名は種別から作り、入力値を入れない。改行・制御文字を含むメールアドレスは拒否する。
- 差出人は `contact@searoute.info`、宛先は Secret の `CONTACT_TO` だけ。メールの入力があれば Reply-To にする。
- `send_email` の binding に `destination_address` は書かない（公開されるため）。差出人は `allowed_sender_addresses` で絞る。無料プランでは検証済みの宛先にしか送れない。
- Secret：`TURNSTILE_SECRET`、`CONTACT_TO`。`secrets.required` に並べ、不足時はデプロイを失敗させる。
- 応答はエラーコードだけを返す。本文・メールアドレス・IP・トークンはログに出さない。

## デプロイ
- Workers Builds（GitHub 連携）で `main` だけを反映する。プレビュービルドは無効。
- 監視パスは `workers/contact/*`、`src/domain/contact.ts`、`package.json`、`package-lock.json`。
- wrangler はルートの devDependency に入れ、lockfile と Dependabot を一本化する。`wrangler.jsonc` は `workers/contact/` に置き、ルートには置かない（Pages に影響させない）。
- `.dev.vars*` を `.gitignore` に追加する。例は `.dev.vars.example` に置く。

## Cloudflare・GitHub の設定

| 作業 | 時期 |
|---|---|
| `contact@searoute.info` のルーティングルール（運営者のアドレスへ転送） | 公開前 |
| Turnstile ウィジェット（Managed、`searoute.info`） | 実装中 |
| Worker の作成・GitHub 連携・Secret の登録 | コード完成後 |
| `main` で CI の `check` を必須にする（任意） | 公開前を推奨 |

- 差出人は `contact@` だが、転送ルールがないとこのアドレス宛のメールは受け取れない。
- Email Sending へのドメイン登録はしない。登録なしで送れることを公開前の実送信で確かめる。送れなければここで止めて方針を見直す。

## 切り替え
1. `main` に Worker のコードを入れ、Worker を作って Secret を登録する。
2. Worker と非公開リンクの `/contact`（noindex・sitemap 対象外）を本番に出し、実際に送信して、受信・Reply-To・迷惑メール判定を確認する。
3. `CONTACT_FORM_URL` を `/contact` に替え、リンクを同じタブで開くようにする。noindex を外し、sitemap・llms.txt に加える。
4. Google フォームの受付を終了する。問題があれば 3 だけを戻す。

プライバシーポリシーは 2 で更新する。取得項目・利用目的・Cloudflare（Turnstile を含む）とメールサービスへの送信・保存期間を書き、最終更新日を変える。保存期間は「対応に必要な期間」とする。

## 確認
- Worker の単体テストを `npm test` に加える：各エラー、上限、Turnstile の失敗・hostname・action 違い、送信失敗、ヘッダー注入、宛先が入力で変わらないこと。
- 型チェック・lint の対象に `workers/` を加える。
- 画面の単体テストと e2e：成功・失敗・入力保持・再送・Turnstile の読み込み失敗。
- ローカルは `wrangler dev` と Turnstile のテストキー。プレビューは画面だけを見る。
- 本番確認はブラウザで行う。

## 実装者に任せること
- 部品とファイルの分け方、文言や余白の細部、Vite から Worker への開発用プロキシ。
- 航路・港ページからの対象ページの自動入力は、今回の範囲外。
