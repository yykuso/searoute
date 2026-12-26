/**
 * 日本国内の航路一覧（routeList.html）と国際航路の一覧（internationalRouteList.html）
 */
import type { RoutePageLayer } from '../../domain/routePage';
import { RouteListFrame, STICKY_HEADING_CLASS } from './RouteListFrame';
import type { RouteListPageViewModel } from './RouteListFrame';
import { RouteTable } from './RouteTable';

interface PageConfig {
    layer: RoutePageLayer;
    trail: Array<{ label: string; href: string }>;
    crumb: string;
    title: string;
    intro: string;
    heading: string;
    anchorId: string;
    tableClassName: string;
    infoClassName: string;
}

const DETAIL_NOTE = '航路名を選ぶと、航路の詳細ページで地図・運航頻度・時刻表（運航事業者の公式サイト）へのリンクを確認できます。';

const PAGES: Record<'domestic' | 'international', PageConfig> = {
    domestic: {
        layer: 'seaRoute',
        trail: [],
        crumb: '航路一覧',
        title: 'フェリー・旅客船 航路一覧',
        intro: `日本全国のフェリー・旅客船・高速船の航路を、事業者名・航路名・船名で一覧にしています。${DETAIL_NOTE}`,
        heading: '国内航路',
        anchorId: 'domestic',
        tableClassName: 'sea-route-table',
        infoClassName: 'info',
    },
    international: {
        layer: 'seaRoute_international',
        trail: [{ label: '航路一覧', href: '/routeList' }],
        crumb: '国際航路',
        title: '国際フェリー・旅客船 航路一覧',
        intro: `国と国を結ぶフェリー・旅客船・高速船の航路を、事業者名・航路名・船名で一覧にしています。${DETAIL_NOTE}`,
        heading: '国際航路',
        anchorId: 'international',
        tableClassName: 'international-sea-route-table',
        infoClassName: 'information',
    },
};

export function RouteListPage({ kind, viewModel }: { kind: 'domestic' | 'international'; viewModel: RouteListPageViewModel }) {
    const { layer, trail, crumb, title, intro, heading, anchorId, tableClassName, infoClassName } = PAGES[kind];
    return (
        <RouteListFrame
            viewModel={viewModel}
            layer={layer}
            trail={trail}
            crumb={crumb}
            title={title}
            // データが無い（開発サーバーで未取得など）ときは件数を出さない
            renderIntro={(rows) => `${intro}${rows.length > 0 ? `掲載航路数：${heading} ${rows.length}件。` : ''}`}
        >
            {({ rows, visibleColumns, search }) => (
                <>
                    <h2 id={anchorId} className={STICKY_HEADING_CLASS}>{heading}</h2>
                    <RouteTable tableClassName={tableClassName} infoClassName={infoClassName} visibleColumns={visibleColumns} rows={rows} search={search} />
                </>
            )}
        </RouteListFrame>
    );
}
