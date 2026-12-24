import { WORLD_REGION_LABELS, worldRegionOf } from './worldRegion';
import type { WorldRegion } from './worldRegion';

export type RouteColumn = 'routeId' | 'businessName' | 'routeName' | 'info' | 'shipName' | 'url';

export interface RouteRow {
    routeId: string;
    businessName?: string;
    routeName?: string;
    info?: string;
    shipName?: string;
    note?: string;
    url?: string;
}

/** lightweight JSON / GeoJSON / 詳細JSON のレコード */
export interface RouteRecord {
    routeId?: string | number | null;
    businessName?: string;
    routeName?: string;
    info?: string;
    information?: string;
    shipName?: string;
    note?: string;
    url?: string;
    [key: string]: unknown;
}

const ROUTE_COLUMNS: RouteColumn[] = ['routeId', 'businessName', 'routeName', 'info', 'shipName', 'url'];
const REQUIRED_ROUTE_COLUMNS = new Set<RouteColumn>(['routeId', 'businessName', 'routeName']);

export function getRouteInfoFromNote(note: unknown): string | undefined {
    if (note === 'season') {
        return '季節運航';
    }
    if (note === 'suspend') {
        return '運休中';
    }
    return undefined;
}

export function compareRouteIds(first: string, second: string): number {
    const firstNumeric = /^\d+$/.test(first);
    const secondNumeric = /^\d+$/.test(second);

    if (firstNumeric && secondNumeric) {
        return Number(first) - Number(second);
    }

    return first.localeCompare(second, 'ja', { numeric: true });
}

export function normalizeRouteRows(data: unknown): RouteRow[] {
    const source = data as { features?: unknown; records?: unknown } | null | undefined;

    if (source && Array.isArray(source.features)) {
        return normalizeGeoJsonRows(source.features as Array<{ properties?: RouteRecord } | null | undefined>);
    }

    if (source && Array.isArray(source.records)) {
        return (source.records as RouteRecord[])
            .map(toRouteRow)
            .sort((first, second) => compareRouteIds(first.routeId, second.routeId));
    }

    if (source && typeof source === 'object') {
        return Object.entries(source as Record<string, RouteRecord>)
            .map(([routeId, detail]) => toRouteRow({ ...detail, routeId }));
    }

    return [];
}

export function getVisibleRouteColumns(rows: RouteRow[]): RouteColumn[] {
    return ROUTE_COLUMNS.filter((column) => {
        if (REQUIRED_ROUTE_COLUMNS.has(column)) {
            return true;
        }

        return rows.some((row) => {
            const value = row[column];
            return value !== undefined && value !== null && value !== '';
        });
    });
}

export function matchesRouteSearchText(text: unknown, query: unknown): boolean {
    return String(text).toLocaleLowerCase('ja').includes(String(query).toLocaleLowerCase('ja'));
}

export function createRouteSearchPattern(query: unknown): RegExp {
    const escapedQuery = String(query).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(${escapedQuery})`, 'gi');
}

function normalizeGeoJsonRows(features: Array<{ properties?: RouteRecord } | null | undefined>): RouteRow[] {
    const routeMap = new Map<string, RouteRow>();

    features.forEach((feature) => {
        const properties: RouteRecord = feature?.properties || {};
        if (properties.routeId === undefined || properties.routeId === null) {
            return;
        }

        const routeId = String(properties.routeId);
        const previous: Partial<RouteRow> = routeMap.get(routeId) || {};

        routeMap.set(routeId, {
            routeId,
            businessName: properties.businessName || previous.businessName,
            routeName: properties.routeName || previous.routeName,
            info: properties.info || properties.information || getRouteInfoFromNote(properties.note) || previous.info,
            shipName: properties.shipName || previous.shipName,
            note: properties.note || previous.note,
            url: properties.url || previous.url,
        });
    });

    return Array.from(routeMap.values())
        .sort((first, second) => compareRouteIds(first.routeId, second.routeId));
}

function toRouteRow(record: RouteRecord): RouteRow {
    return {
        routeId: String(record.routeId),
        businessName: record.businessName,
        routeName: record.routeName,
        info: record.info || record.information || getRouteInfoFromNote(record.note),
        shipName: record.shipName,
        note: record.note,
        url: record.url,
    };
}

/** 航路の地図共有リンク（相対URL。ビルド時描画とクライアント描画で同一になる） */
export function buildRouteMapPath(routeId: string, sourceId: string): string {
    const params = new URLSearchParams({ share: 'route', routeId, sourceId });
    return `./?${params.toString()}`;
}

/** 一覧で先に出す国。ほかの国は、この後ろにコード順で出す */
const LEADING_COUNTRIES = ['KR', 'TW', 'HK', 'TH', 'PH', 'ID', 'VN', 'MY', 'CN'];

export interface RouteRegionGroup<T> {
    region: WorldRegion;
    countries: Array<{ country: string; rows: T[] }>;
}

/** 海外の国内航路を、地域 → 国（routeId の先頭 2 文字）に分ける。国の中の並びは変えない */
export function groupRowsByRegion<T extends { routeId: string }>(rows: T[]): Array<RouteRegionGroup<T>> {
    const rowsByCountry = new Map<string, T[]>();
    for (const row of rows) {
        const country = row.routeId.slice(0, 2);
        const countryRows = rowsByCountry.get(country);
        if (countryRows) countryRows.push(row);
        else rowsByCountry.set(country, [row]);
    }
    const rank = (country: string) => {
        const index = LEADING_COUNTRIES.indexOf(country);
        return index < 0 ? LEADING_COUNTRIES.length : index;
    };
    const countries = [...rowsByCountry.keys()].sort((first, second) => rank(first) - rank(second) || (first < second ? -1 : 1));
    return (Object.keys(WORLD_REGION_LABELS) as WorldRegion[]).flatMap((region) => {
        const inRegion = countries.filter((country) => worldRegionOf(country) === region);
        return inRegion.length > 0 ? [{ region, countries: inRegion.map((country) => ({ country, rows: rowsByCountry.get(country) ?? [] })) }] : [];
    });
}
