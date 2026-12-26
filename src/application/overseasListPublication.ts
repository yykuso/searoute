/**
 * 海外の地域ごとの航路一覧（/overseasRouteList/<地域>）の head を組み立てる純関数
 */
import { overseasRegionPath } from '../domain/routeListPath';
import type { ListedRegion } from '../domain/routeListPath';
import { OVERSEAS_ROUTE_LIST_PATH } from '../domain/routePage';
import { WORLD_REGION_LABELS } from '../domain/worldRegion';
import { breadcrumbJsonLd, metaTags } from './portPagePublication';

const SITE_TITLE = 'おでかけ航路マップ';
/** 説明文に並べる国の上限（長くなりすぎないように） */
const MAX_COUNTRIES_IN_DESCRIPTION = 6;

/** @param countryNames その地域で航路を載せている国の名前（一覧に出す順） */
export function buildOverseasRegionHead(region: ListedRegion, countryNames: string[], siteUrl: string): string {
    const label = WORLD_REGION_LABELS[region];
    const url = `${siteUrl}${overseasRegionPath(region)}`;
    const names = countryNames.slice(0, MAX_COUNTRIES_IN_DESCRIPTION).join('・');
    const more = countryNames.length > MAX_COUNTRIES_IN_DESCRIPTION ? 'など' : '';
    return [
        ...metaTags({
            title: `${label}の国内フェリー・旅客船 航路一覧 | ${SITE_TITLE}`,
            description: `${label}${names && `（${names}${more}）`}の国内を結ぶフェリー・旅客船の航路一覧。国ごとに並び、事業者名・航路名・船名で検索できます。`
                + '航路名から詳細ページを開くと、地図・運航頻度・時刻表（運航事業者の公式サイト）へのリンクを確認できます。',
            url,
            type: 'website',
        }),
        breadcrumbJsonLd([
            { name: SITE_TITLE, item: `${siteUrl}/` },
            { name: '航路一覧', item: `${siteUrl}/routeList` },
            { name: '海外の国内航路', item: `${siteUrl}${OVERSEAS_ROUTE_LIST_PATH}` },
            { name: label, item: url },
        ]),
    ].join('\n');
}
