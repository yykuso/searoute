/**
 * 航路一覧・航路詳細ページ共通のヘッダー（サイト名＋マップ・航路一覧へのリンク）
 * - rootHref：一覧（ルート直下）は './'、詳細（/route/<id>/ 配下）は '/'（相対リンクが壊れるため）
 * - current：現在ページのリンクに aria-current="page" と強調表示を付ける（該当なしは null）
 * - 背景は favicon の青（--rl-header-bg）。サイト名の横に favicon の絵柄（背景なしの icon-mark.svg）を並べ、マップへのリンクにする
 */
import { Icon } from './Icon';

const LINK_CLASS = 'flex min-w-11 flex-col items-center rounded-md px-1.5 py-0.5 text-[0.6875rem] leading-tight font-bold text-white hover:bg-white/15';
const CURRENT_LINK_CLASS = 'flex min-w-11 flex-col items-center rounded-md bg-white/20 px-1.5 py-0.5 text-[0.6875rem] leading-tight font-bold text-white';

type SiteHeaderPage = 'map' | 'routeList';

export function SiteHeader({ rootHref, current }: { rootHref: './' | '/'; current: SiteHeaderPage | null }) {
    const items: Array<{ page: SiteHeaderPage; href: string; label: string; icon: string }> = [
        { page: 'map', href: rootHref, label: 'マップ', icon: 'fas fa-map text-base' },
        { page: 'routeList', href: `${rootHref}routeList`, label: '航路一覧', icon: 'fas fa-ship text-base' },
    ];
    return (
        <header className="sticky top-0 z-30 h-(--rl-header-h) bg-(--rl-header-bg) text-white">
            <div className="mx-auto flex h-full max-w-[1200px] items-center justify-between px-3">
                <p className="text-base font-bold sm:text-lg">
                    <a href={rootHref} className="flex items-center gap-1.5 rounded-md hover:opacity-90">
                        <img src={`${rootHref}img/icon-mark.svg`} alt="" width={40} height={40} className="size-10" />
                        <span>おでかけ航路マップ</span>
                    </a>
                </p>
                <nav>
                    <ul className="flex gap-0.5">
                        {items.map(({ page, href, label, icon }) => (
                            <li key={page}>
                                <a
                                    href={href}
                                    title={label}
                                    aria-current={page === current ? 'page' : undefined}
                                    className={page === current ? CURRENT_LINK_CLASS : LINK_CLASS}
                                >
                                    <Icon className={icon} />
                                    <span>{label}</span>
                                </a>
                            </li>
                        ))}
                    </ul>
                </nav>
            </div>
        </header>
    );
}
