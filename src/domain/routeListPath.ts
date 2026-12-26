/**
 * 航路一覧の各ページの場所（日本国内・国際・海外国内の国の一覧・海外の地域ごと）
 */
import { regionLabel } from './portPage';
import { OVERSEAS_ROUTE_LIST_PATH, ROUTE_PAGE_LAYERS } from './routePage';
import type { RoutePageRecord } from './routePage';
import { WORLD_REGION_CODES, worldRegionOf } from './worldRegion';
import type { WorldRegion } from './worldRegion';

/** 一覧ページのある地域（「その他」はページを作らない） */
export type ListedRegion = Exclude<WorldRegion, 'other'>;

export const LISTED_REGIONS = Object.keys(WORLD_REGION_CODES) as ListedRegion[];

export type RouteListPage =
    | { kind: 'domestic' }
    | { kind: 'international' }
    /** 海外の地域と国の一覧（航路の表は地域ごとのページにある） */
    | { kind: 'overseas' }
    | { kind: 'overseas-region'; region: ListedRegion };

export function overseasRegionPath(region: WorldRegion): string {
    return `${OVERSEAS_ROUTE_LIST_PATH}/${region}`;
}

/** 国の見出しの id。韓国は、韓国だけの表だったころのリンク（#korea）を残す */
export function countryAnchorId(country: string): string {
    return country === 'KR' ? 'korea' : `country-${country.toLowerCase()}`;
}

/** 一覧の、その国の表の場所 */
export function overseasCountryPath(country: string): string {
    return `${overseasRegionPath(worldRegionOf(country))}#${countryAnchorId(country)}`;
}

/** 開いている URL がどの一覧ページか（手元の確認では .html が付く） */
export function parseRouteListPage(pathname: string): RouteListPage {
    const path = pathname.replace(/\.html$/, '').replace(/\/$/, '');
    if (path === OVERSEAS_ROUTE_LIST_PATH) return { kind: 'overseas' };
    const region = LISTED_REGIONS.find((item) => path === overseasRegionPath(item));
    if (region) return { kind: 'overseas-region', region };
    return { kind: path === ROUTE_PAGE_LAYERS.seaRoute_international.listPath ? 'international' : 'domestic' };
}

/** 航路詳細ページのパンくずに出す一覧（トップと航路自身は含まない） */
export function routeListTrail({ layer, routeId }: Pick<RoutePageRecord, 'layer' | 'routeId'>): Array<{ label: string; href: string }> {
    const { label, listPath } = ROUTE_PAGE_LAYERS[layer];
    const trail = [{ label: '航路一覧', href: '/routeList' }, { label, href: listPath }];
    if (layer !== 'seaRoute_overseas') return trail;
    const country = routeId.slice(0, 2);
    return [...trail, { label: regionLabel(country), href: overseasCountryPath(country) }];
}
