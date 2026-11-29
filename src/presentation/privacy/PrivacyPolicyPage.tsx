/**
 * プライバシーポリシーページ（/privacy。雛形は privacy.html）
 * ビルド時にプリレンダリングした静的ページ。本文は地図画面のモーダルと共用
 */
import { PrivacyPolicyContent } from '../common/PrivacyPolicyContent';
import { Breadcrumbs } from '../common/Breadcrumbs';
import { SiteHeader } from '../common/SiteHeader';

export function PrivacyPolicyPage() {
    return (
        <div className="privacy-page min-h-screen bg-white text-sm text-slate-800">
            <SiteHeader rootHref="/" current={null} />
            <main className="mx-auto max-w-[960px] px-3 pt-3 pb-10">
                <Breadcrumbs trail={[]} current="プライバシーポリシー" />
                <h1 className="mt-0 mb-3 text-xl font-bold sm:text-2xl">プライバシーポリシー</h1>
                <PrivacyPolicyContent />
            </main>
        </div>
    );
}
