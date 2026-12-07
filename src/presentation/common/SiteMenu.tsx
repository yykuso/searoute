/**
 * ヘッダー右端のメニュー（「その他」ボタンと、右から出るサイトの案内ページ（サイト情報以外）へのリンク一覧のパネル）
 *
 * 地図以外のページは React でハイドレーションしないので、開閉は <details> に任せる（スクリプトなしでも開閉できる）。
 * ×ボタン・背景タップ・Esc キー・リンク押下で閉じる処理は siteMenuBinding.ts（document に 1 回だけ登録）。
 * パネルの見た目（右からのスライド・開いている間ヘッダーを最前面にする）は src/styles/tailwind.css の .site-menu。
 */
import { Icon } from './Icon';
import { SITE_INFO_LINKS } from './siteInfo';
import { SITE_MENU_CLOSE_ATTRIBUTE } from './siteMenuBinding';

/** サイト情報（/about）はヘッダーの「ご案内」に常に出ているので、パネルには入れない */
const MENU_LINKS = SITE_INFO_LINKS.filter(({ href }) => href !== '/about');

export function SiteMenu({ buttonClassName }: { buttonClassName: string }) {
    return (
        <details className="site-menu">
            {/* 見た目はナビのボタン（SiteHeader の LINK_CLASS）と同じ「アイコン＋ラベル」にそろえる */}
            <summary className={`${buttonClassName} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
                <Icon className="fas fa-bars text-base" />
                <span>その他</span>
            </summary>
            {/* cursor-pointer：iOS Safari はクリックできる見た目でない要素のタップでは click を document まで届けないため */}
            <div {...{ [SITE_MENU_CLOSE_ATTRIBUTE]: '' }} className="site-menu-backdrop fixed inset-0 cursor-pointer bg-black/40" aria-hidden="true" />
            <div className="site-menu-panel fixed inset-y-0 right-0 flex w-72 max-w-[85vw] flex-col bg-white pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] text-slate-800 shadow-xl">
                <div className="flex h-(--rl-header-h) shrink-0 items-center justify-between border-b border-slate-200 pr-1.5 pl-4">
                    <p className="m-0 text-sm font-bold text-slate-500">その他</p>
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
                        {MENU_LINKS.map(({ href, label }) => (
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
