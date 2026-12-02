/**
 * サイトの案内ページ（サイト情報・データ・ライセンス・利用規約・プライバシーポリシー）共通のレイアウトと文章の部品
 * どれもビルド時にプリレンダリングした静的ページ（React ではハイドレーションしない）
 */
import type { ReactNode } from 'react';
import { Breadcrumbs } from '../common/Breadcrumbs';
import { PAGE_TITLE_CLASS, SECTION_HEADING_CLASS } from '../common/headingStyles';
import { SiteFooter } from '../common/SiteFooter';
import { SiteHeader } from '../common/SiteHeader';

export function InfoPageLayout({ title, current = null, children }: { title: string; current?: 'about' | null; children: ReactNode }) {
    return (
        <div className="info-page flex min-h-screen flex-col bg-white text-sm text-slate-800">
            <SiteHeader rootHref="/" current={current} />
            <main className="mx-auto w-full max-w-240 flex-1 px-3 pt-3 pb-10">
                <Breadcrumbs trail={[]} current={title} />
                <h1 className={PAGE_TITLE_CLASS}>{title}</h1>
                <div className="max-w-180 text-[15px] leading-relaxed">{children}</div>
            </main>
            <SiteFooter />
        </div>
    );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section>
            <h2 className={SECTION_HEADING_CLASS}>{title}</h2>
            {/* 見出しの帯より内側に寄せて、見出しに属する本文だと分かるようにする */}
            <div className="space-y-3 px-4">{children}</div>
        </section>
    );
}

export function BulletList({ children }: { children: ReactNode }) {
    return <ul className="list-disc space-y-1 pl-6">{children}</ul>;
}

/** 文中のリンク。外部サイト（https://）は新しいタブで開く */
export function TextLink({ href, id, children }: { href: string; id?: string; children: ReactNode }) {
    const external = href.startsWith('https://') ? { target: '_blank', rel: 'noopener noreferrer' } : {};
    return <a href={href} id={id} {...external} className="font-semibold text-(--rl-sea-ink) underline">{children}</a>;
}
