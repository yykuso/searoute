# お問い合わせフォーム 実装計画

**Goal:** `/contact` から送った問い合わせを、専用 Worker が運営者へメールする。

**Architecture:** 静的ページ（プリレンダリング＋バインド）→ `POST /api/contact` → Worker（Rate Limit・検証・Turnstile・send_email）。上限値と検証は `src/domain/contact.ts` を両方で使う。

**Tech Stack:** 既存構成 + wrangler（devDependency）

**Spec:** docs/superpowers/specs/2026-12-02-contact-form-design.md

## Global Constraints
- 受信先アドレス・シークレット・アカウント ID をリポジトリに書かない。D1・自動返信なし。
- 本文 4,000 字、メール 254 字、URL 2,048 字、本文サイズ 32 KiB、60 秒 5 回。
- 差出人 `contact@searoute.info`、宛先は Secret の `CONTACT_TO`。

## Review Focus
- 送信ボタンの連打 → 1 回だけ送る
- Turnstile 未完了・期限切れ → 送らずに案内する
- Worker が JSON 以外（1027 など）を返す・通信切断 → 入力を残して失敗表示
- 改行や制御文字を含むメール、ユーザー情報付き・別ホストの URL → 400
- Content-Length の無い大きな本文 → 413

## Tasks
- [x] 1. `src/domain/contact.ts`：`validateContact(input: unknown): ContactValidation`。テスト tests/domain/contact.test.ts
- [x] 2. `workers/contact/src/index.ts`：`handleContact(request, env, fetchImpl)`。仕様の表の順。wrangler.jsonc・.dev.vars.example・tsconfig.worker.json・.gitignore。テスト tests/workers/contact.test.ts
- [x] 3. `/contact`：ContactPage・contactFormBinding・main-contact、vite の経路・プロキシ、noindex・sitemap 除外、プライバシーポリシー。単体テストと e2e
- [x] 4. 仕様書・README。typecheck・lint・test・e2e・`wrangler deploy --dry-run`・ローカル送信
- [ ] 5.（別 PR・本番の実送信後）CONTACT_FORM_URL の切り替え、noindex 解除、sitemap・llms.txt
