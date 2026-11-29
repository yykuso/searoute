/**
 * 航路一覧・航路詳細・プライバシーポリシーページの Cookie 通知バナー（#cookie-banner）
 *
 * ビルド時に HTML 文字列にして body 末尾へ置き、React ではハイドレーションしない（閉じる操作は cookieBannerBinding.ts）。
 * 表示は地図画面と同じく、head のインラインスクリプトが付ける <html data-cookie-banner="show"> とインライン CSS で決める
 * （vite.config.ts の searoute:cookie-banner-head）。プライバシーポリシーはモーダルではなく専用ページへリンクする。
 */
export function StaticCookieBanner() {
    return (
        <div
            id="cookie-banner"
            className="site-cookie-banner fixed inset-x-0 bottom-0 z-50 bg-slate-800 px-5 py-4 text-slate-100 shadow-[0_-2px_12px_rgba(0,0,0,0.3)]"
            role="note"
            aria-label="Cookieの利用について"
        >
            <div className="mx-auto flex max-w-[900px] items-start gap-3">
                <p className="m-0 flex-1 text-xs leading-relaxed text-slate-300">
                    当サイトは、表示設定の保存とアクセス解析のためにCookieを使用しています。このバナーを閉じると、Cookieの利用に同意いただいたものとみなします。Cookieはブラウザの設定で無効にできます。
                    詳しくは<a href="/privacy" className="text-sky-300 underline hover:text-sky-200">プライバシーポリシー</a>をご確認ください。
                </p>
                <button
                    type="button"
                    id="cookie-close-btn"
                    aria-label="閉じる"
                    className="shrink-0 cursor-pointer border-0 bg-transparent px-1 text-2xl leading-none text-slate-400 transition-colors hover:text-slate-100"
                >&times;</button>
            </div>
        </div>
    );
}
