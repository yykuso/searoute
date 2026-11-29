/**
 * サイト情報ページ（/about。雛形は about.html）
 * ビルド時にプリレンダリングした静的ページ。本文は地図画面のサイト情報モーダルと共用
 */
import { Breadcrumbs } from '../common/Breadcrumbs';
import { Icon } from '../common/Icon';
import { SiteFooter } from '../common/SiteFooter';
import { SiteHeader } from '../common/SiteHeader';
import { DeveloperInfoContent, SiteInfoContent } from '../common/SiteInfoContent';

const SECTION_HEADING_CLASS = 'mt-6 mb-2 border-l-4 border-(--rl-sea-deep) pl-2 text-base font-bold';

export function AboutPage({ buildNumber }: { buildNumber: string }) {
    return (
        <div className="about-page min-h-screen bg-white text-sm text-slate-800">
            <SiteHeader rootHref="/" current="about" />
            <main className="mx-auto max-w-[960px] px-3 pt-3 pb-10">
                <Breadcrumbs trail={[]} current="サイト情報" />
                <h1 className="mt-0 mb-3 text-xl font-bold sm:text-2xl">サイト情報</h1>
                <SiteInfoContent
                    buildNumber={buildNumber}
                    privacyLink={(
                        <a href="/privacy" className="pl-3 flex items-center gap-1 font-bold text-sky-600 hover:underline">
                            <Icon className="fa-solid fa-lock" />
                            プライバシーポリシーを読む
                        </a>
                    )}
                />
                <h2 className={SECTION_HEADING_CLASS}>開発者について</h2>
                <DeveloperInfoContent />
            </main>
            <SiteFooter />
        </div>
    );
}
