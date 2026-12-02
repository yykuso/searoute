/** お問い合わせページ（/contact。雛形は contact.html）。送信の動作は contactFormBinding.ts が付ける */
import type { ReactNode } from 'react';
import { CONTACT_CATEGORIES, CONTACT_LIMITS } from '../../domain/contact';
import { OPERATOR_HANDLE, OPERATOR_TWITTER_URL } from '../common/siteInfo';
import { InfoPageLayout, TextLink } from './InfoPageLayout';

const FIELD_CLASS = 'mt-1 block w-full rounded border border-slate-400 bg-white px-3 py-2 text-base';

function Field({ id, label, note, children }: { id: string; label: string; note: string; children: ReactNode }) {
    return (
        <div>
            <label htmlFor={id} className="font-semibold">{label}<span className="ml-2 text-xs font-normal text-slate-600">{note}</span></label>
            {children}
        </div>
    );
}

export function ContactPage() {
    const twitter = <TextLink href={OPERATOR_TWITTER_URL}>Twitter（{OPERATOR_HANDLE}）</TextLink>;
    return (
        <InfoPageLayout title="お問い合わせ">
            <p>航路データの追加・修正依頼、機能のご要望、その他のお問い合わせはこちらからお送りください。すべてのお問い合わせに返信できるとは限りません。</p>
            <noscript>
                <p className="mt-3 font-semibold">送信にはJavaScriptが必要です。使えない場合は{twitter}へご連絡ください。</p>
            </noscript>
            <p id="contact-unavailable" hidden className="mt-3 font-semibold">
                このページからは送信できません。<TextLink href="https://searoute.info/contact">おでかけ航路マップのお問い合わせページ</TextLink>をご利用ください。
            </p>
            <form id="contact-form" noValidate className="mt-4 space-y-4">
                <Field id="contact-category" label="種別" note="必須">
                    <select id="contact-category" name="category" className={FIELD_CLASS}>
                        {CONTACT_CATEGORIES.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                    </select>
                </Field>
                <Field id="contact-message" label="本文" note={`必須・${CONTACT_LIMITS.message.toLocaleString('ja-JP')}字まで`}>
                    <textarea id="contact-message" name="message" required rows={8} maxLength={CONTACT_LIMITS.message} className={FIELD_CLASS} />
                </Field>
                <Field id="contact-email" label="メールアドレス" note="任意・返信が必要な場合のみ">
                    <input id="contact-email" name="email" type="email" autoComplete="email" maxLength={CONTACT_LIMITS.email} className={FIELD_CLASS} />
                </Field>
                <Field id="contact-page-url" label="対象ページのURL" note="任意・当サイトのページのみ">
                    <input id="contact-page-url" name="pageUrl" type="url" inputMode="url" maxLength={CONTACT_LIMITS.pageUrl} placeholder="https://searoute.info/…" className={FIELD_CLASS} />
                </Field>
                {/* ハニーポット。人には見えず、読み上げ・Tab 移動の対象にもならない */}
                <div hidden aria-hidden="true">
                    <input name="website" type="text" tabIndex={-1} autoComplete="off" />
                </div>
                <div id="contact-turnstile" className="min-h-16" />
                <p>送信前に<a href="/privacy" target="_blank" className="font-semibold text-(--rl-sea-ink) underline">プライバシーポリシー</a>をご確認ください。</p>
                <button id="contact-submit" type="submit" disabled className="rounded bg-(--rl-sea-ink) px-6 py-2 font-semibold text-white disabled:opacity-50">送信する</button>
            </form>
            <p id="contact-status" role="status" tabIndex={-1} className="mt-4 font-semibold" />
            <p id="contact-fallback" hidden className="mt-2">解決しない場合は{twitter}へご連絡ください。</p>
        </InfoPageLayout>
    );
}
