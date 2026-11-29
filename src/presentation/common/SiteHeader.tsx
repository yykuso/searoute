/**
 * 全ページ共通のヘッダー（サイト名＋マップ・航路一覧・サイト情報へのリンク。ボタンのラベルは短く「マップ・航路・ご案内」）
 * - 地図画面（variant="map"）は画面に固定し、PWA でステータスバーの裏に入る分（safe-area）だけ下げる。サイト名を h1 にする
 * - rootHref：一覧（ルート直下）は './'、詳細（/route/<id>/ 配下）は '/'（相対リンクが壊れるため）
 * - current：現在ページのリンクに aria-current="page" と強調表示を付ける（該当なしは null）
 * - 背景は favicon の青（--rl-header-bg）。サイト名の横に favicon の絵柄（背景なしの icon-mark.svg）を並べ、マップへのリンクにする
 * - 画面幅が足りないときはナビのボタンを優先し、サイト名の文字を隠してアイコンだけにする（幅の判定はブラウザの折り返しに任せる）
 */
import { Icon } from './Icon';

const LINK_CLASS = 'flex w-10 flex-col items-center gap-0.5 rounded-md px-0.5 py-0.5 text-[0.6875rem] leading-tight font-bold whitespace-nowrap text-white hover:bg-white/15';
const CURRENT_LINK_CLASS = 'flex w-10 flex-col items-center gap-0.5 rounded-md bg-white/20 px-0.5 py-0.5 text-[0.6875rem] leading-tight font-bold whitespace-nowrap text-white';

type SiteHeaderPage = 'map' | 'routeList' | 'about';

const HEADER_CLASS = {
    // iOS Safari（ツールバーが小さくなった状態など）でヘッダーより上に本文の白が見えないよう、上方向へ画面の高さぶん同じ青を伸ばす。
    // ページの先頭ではこの帯は画面の外（ページの上）に出るので見えない
    page: "sticky top-0 before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-screen before:bg-(--rl-header-bg) before:content-['']",
    // 地図の位置（public/css/common.css の #map）はこの高さ（ヘッダー＋safe-area）に合わせている
    map: 'site-header-map fixed inset-x-0 top-0 box-content pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]',
};

export function SiteHeader({ rootHref, current, variant = 'page' }: {
    rootHref: './' | '/';
    current: SiteHeaderPage | null;
    variant?: 'page' | 'map';
}) {
    const Title = variant === 'map' ? 'h1' : 'p';
    const items: Array<{ page: SiteHeaderPage; href: string; label: string; icon: string }> = [
        { page: 'map', href: rootHref, label: 'マップ', icon: 'fas fa-map text-base' },
        { page: 'routeList', href: `${rootHref}routeList`, label: '航路', icon: 'fas fa-ship text-base' },
        { page: 'about', href: `${rootHref}about`, label: 'ご案内', icon: 'fas fa-circle-info text-base' },
    ];
    return (
        <header className={`${HEADER_CLASS[variant]} z-30 h-(--rl-header-h) bg-(--rl-header-bg) text-white`}>
            <div className="mx-auto flex h-full max-w-300 items-center justify-between gap-2 px-2.5">
                <Title className="m-0 min-w-0 text-base font-bold sm:text-lg">
                    {/* 入りきらないときはサイト名が 2 行目へ折り返し、高さ（h-10）で切れて見えなくなる（アイコンだけ残る。読み上げは残る） */}
                    <a href={rootHref} className="flex h-10 max-w-full flex-wrap items-center gap-x-1 overflow-hidden rounded-md hover:opacity-90">
                        <img src={`${rootHref}img/icon-mark.svg`} alt="" width={40} height={40} className="size-10 shrink-0" />
                        <span className="leading-10 whitespace-nowrap">おでかけ航路マップ</span>
                    </a>
                </Title>
                <nav className="shrink-0">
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
