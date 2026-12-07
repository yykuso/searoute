/**
 * 全ページ共通のヘッダー（サイト名＋マップ・航路一覧・港一覧・サイト情報へのリンク。ボタンのラベルは短く「マップ・航路・港・ご案内」）
 * - 地図画面（variant="map"）は画面に固定し、PWA でステータスバーの裏に入る分（safe-area）だけ下げる。サイト名を h1 にする
 * - rootHref：一覧（ルート直下）は './'、詳細（/route/<id>/ 配下）は '/'（相対リンクが壊れるため）
 * - current：現在ページのリンクに aria-current="page" と強調表示を付ける（該当なしは null）
 * - 背景は favicon の青（--rl-header-bg）。サイト名のロゴ（logo-text.svg。白一色＋水色の波線）の横に favicon の絵柄（背景なしの icon-mark.svg）を並べ、マップへのリンクにする
 * - 画面幅が足りないときはナビのボタンを優先し、サイト名のロゴを隠してアイコンだけにする（幅の判定はブラウザの折り返しに任せる）
 *   スマホ（sm 未満）は余白・ロゴ・文字を少し詰め、幅 390px（iPhone の標準サイズ）からサイト名のロゴまで入るようにしている
 * - 右端にメニュー（SiteMenu。ボタンのラベルは「その他」。サイトの案内ページへのリンク一覧）を置く。地図画面にはフッターが無いので、規約などへはここから行く
 */
import { Icon } from './Icon';
import { SiteMenu } from './SiteMenu';

const LINK_CLASS = 'flex w-[38px] flex-col items-center gap-0.5 rounded-md px-0.5 pt-[5px] pb-[3px] text-[0.6875rem] leading-tight font-bold whitespace-nowrap text-white hover:bg-white/15';
const CURRENT_LINK_CLASS = 'flex w-[38px] flex-col items-center gap-0.5 rounded-md bg-white/20 px-0.5 pt-[5px] pb-[3px] text-[0.6875rem] leading-tight font-bold whitespace-nowrap text-white';

type SiteHeaderPage = 'map' | 'routeList' | 'port' | 'about';

const HEADER_CLASS = {
    // iOS Safari で URL バーが伸び縮みする一瞬、ヘッダーの上に白い帯が見えることがある（ページ外側の領域で、html の背景色でしか消せない）。
    // html を青にすると高速スクロール時やフッターの下まで青くなるので、白い帯は受け入れている
    page: 'sticky top-0',
    // 地図の位置（public/css/common.css の #map）はこの高さ（ヘッダー＋safe-area）に合わせている
    // touch-none：ヘッダー上のピンチでページ全体が拡大されて地図画面が崩れるのを防ぐ（タップは効く）。
    // ほかのページは拡大できないと読みにくい人がいるので付けない
    map: 'site-header-map touch-none fixed inset-x-0 top-0 box-content pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]',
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
        { page: 'port', href: `${rootHref}port/`, label: '港', icon: 'fas fa-anchor text-base' },
        { page: 'about', href: `${rootHref}about`, label: 'ご案内', icon: 'fas fa-circle-info text-base' },
    ];
    return (
        // font-sans：地図画面は body のフォント（common.css の 'Inter', sans-serif）が違うので、どのページでも同じ字形・大きさに見えるようそろえる
        <header className={`${HEADER_CLASS[variant]} z-30 h-(--rl-header-h) font-sans bg-(--rl-header-bg) text-white`}>
            <div className="mx-auto flex h-full max-w-300 items-center justify-between gap-1 px-2 sm:gap-2 sm:px-2.5">
                <Title className="m-0 min-w-0 text-[15px] font-bold sm:text-lg">
                    {/* 入りきらないときはサイト名が 2 行目へ折り返し、高さ（h-10）で切れて見えなくなる（アイコンだけ残る。読み上げは残る） */}
                    <a href={rootHref} className="flex h-10 max-w-full flex-wrap items-center overflow-hidden rounded-md hover:opacity-90">
                        <img src={`${rootHref}img/icon-mark.svg`} alt="" width={40} height={40} className="size-9 shrink-0 sm:size-10" />
                        <img src={`${rootHref}img/logo-text.svg`} alt="" width={142} height={23} className="h-[22px] w-auto shrink-0 translate-y-0.5 sm:h-6" />
                        <span className="sr-only">おでかけ航路マップ</span>
                    </a>
                </Title>
                <div className="flex shrink-0 items-center">
                    <nav aria-label="メイン" className="shrink-0">
                        <ul className="flex">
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
                    <SiteMenu buttonClassName={LINK_CLASS} />
                </div>
            </div>
        </header>
    );
}
