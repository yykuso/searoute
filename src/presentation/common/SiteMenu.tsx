/**
 * ヘッダー右端のメニュー（ハンバーガーボタンと、右から出るサイトの案内ページへのリンク一覧のパネル）
 *
 * 地図以外のページは React でハイドレーションしないので、開閉は <details> に任せる（スクリプトなしでも開閉できる）。
 * ×ボタン・背景タップ・Esc キー・リンク押下で閉じる処理は siteMenuBinding.ts（document に 1 回だけ登録）。
 * パネルの見た目（右からのスライド・開いている間ヘッダーを最前面にする）は src/styles/tailwind.css の .site-menu。
 */
import { Icon } from './Icon';
import { SITE_INFO_LINKS } from './siteInfo';
import { SITE_MENU_CLOSE_ATTRIBUTE } from './siteMenuBinding';

export function SiteMenu() {
    return (
        <details className="site-menu">
            {/* 他のナビのボタンより細くして、狭い画面でもサイト名の文字を残せるようにする（ラベルは読み上げだけ） */}
            <summary
                aria-label="メニュー"
                title="メニュー"
                className="flex h-10 w-6 cursor-pointer list-none items-center justify-center rounded-md text-white hover:bg-white/15 [&::-webkit-details-marker]:hidden"
            >
                <Icon className="fas fa-bars text-lg" />
            </summary>
            <div {...{ [SITE_MENU_CLOSE_ATTRIBUTE]: '' }} className="site-menu-backdrop fixed inset-0 bg-black/40" aria-hidden="true" />
            <div className="site-menu-panel fixed inset-y-0 right-0 flex w-72 max-w-[85vw] flex-col bg-white pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] text-slate-800 shadow-xl">
                <div className="flex h-(--rl-header-h) shrink-0 items-center justify-between border-b border-slate-200 pr-1.5 pl-4">
                    <p className="m-0 text-sm font-bold text-slate-500">メニュー</p>
                    <button
                        type="button"
                        {...{ [SITE_MENU_CLOSE_ATTRIBUTE]: '' }}
                        aria-label="閉じる"
                        className="flex size-10 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-slate-500 hover:bg-slate-100"
                    >
                        <Icon className="fas fa-xmark text-xl" />
                    </button>
                </div>
                <nav aria-label="サイトの案内" className="overflow-y-auto">
                    <ul className="m-0 list-none p-0">
                        {SITE_INFO_LINKS.map(({ href, label }) => (
                            <li key={href}>
                                <a href={href} className="block border-b border-slate-100 px-4 py-3.5 text-[15px] font-semibold text-slate-800 hover:bg-slate-50">
                                    {label}
                                </a>
                            </li>
                        ))}
                    </ul>
                </nav>
            </div>
        </details>
    );
}
