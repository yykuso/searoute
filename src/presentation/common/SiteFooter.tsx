/**
 * 航路一覧・航路詳細ページ共通のフッター（プライバシーポリシーへのリンク）
 * Cookie バナーを閉じた後もポリシーを読めるようにする
 */
export function SiteFooter() {
    return (
        <footer className="border-t border-slate-200 py-4 text-center text-xs text-slate-500">
            <a href="/privacy" className="text-(--rl-sea-ink) underline">プライバシーポリシー</a>
        </footer>
    );
}
