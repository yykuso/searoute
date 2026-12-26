/**
 * 航路詳細ページ（/route/<routeId>/）用のデータ型と純関数
 */
import { compareRouteIds } from './route';

export type RoutePageLayer = 'seaRoute' | 'seaRoute_international' | 'seaRoute_overseas';

/** config の RouteLayerId の部分集合（domain は config に依存できないため構造的に同じ値を持つ） */
export type RoutePageSourceId = 'geojson_sea_route' | 'geojson_international_sea_route' | 'geojson_overseas_sea_route';

export interface RoutePort {
    name: string;
    lon: number;
    lat: number;
}

export interface WikipediaLink {
    title: string;
    url: string;
}

export interface RoutePageRecord {
    routeId: string;
    layer: RoutePageLayer;
    businessName?: string;
    routeName?: string;
    url?: string;
    info?: string;
    freq?: number;
    freqInfo?: string;
    car?: number;
    bike?: number;
    bicycle?: number;
    shipName?: string;
    /** 乗船時間（文章。区間・船種で違うものは「、」区切りで併記） */
    durationInfo?: string;
    /** 紹介文（航路の特徴・乗り方・注意点。段落は空行区切り） */
    description?: string;
    /** 事業者・航路・島の Wikipedia 記事（参考情報） */
    wikipedia?: WikipediaLink[];
    note?: string;
    /** 地図の線の色（#rrggbb） */
    color?: string;
    bbox?: [number, number, number, number];
    lastChecked?: string;
    ports: RoutePort[];
}

/** 海外の国内航路の一覧（地域と国の一覧。航路の表は、この下の地域ごとのページにある。src/domain/routeListPath.ts） */
export const OVERSEAS_ROUTE_LIST_PATH = '/overseasRouteList';

/** listPath は、その種類の航路が載っている一覧の場所 */
export const ROUTE_PAGE_LAYERS: Record<RoutePageLayer, { sourceId: RoutePageSourceId; label: string; listPath: string }> = {
    seaRoute: { sourceId: 'geojson_sea_route', label: '国内航路', listPath: '/routeList#domestic' },
    seaRoute_international: { sourceId: 'geojson_international_sea_route', label: '国際航路', listPath: '/internationalRouteList' },
    seaRoute_overseas: { sourceId: 'geojson_overseas_sea_route', label: '海外の国内航路', listPath: OVERSEAS_ROUTE_LIST_PATH },
};

/** 韓国だけだったころのレイヤー名を今の名前に直す（データの切り替えが終わるまで、配信される JSON に残る） */
export function normalizeRouteLayer(layer: string): string {
    return layer === 'seaRoute_KR' ? 'seaRoute_overseas' : layer;
}

/** 韓国だけだったころの sourceId を今の名前に直す（前の共有 URL と、保存済みの Cookie に残るので消さない） */
export function normalizeRouteSourceId(sourceId: string): string {
    return sourceId === 'geojson_KR_sea_route' ? 'geojson_overseas_sea_route' : sourceId;
}

function isRoutePageLayer(value: unknown): value is RoutePageLayer {
    return typeof value === 'string' && Object.prototype.hasOwnProperty.call(ROUTE_PAGE_LAYERS, value);
}

/** routePages.json を読み、未知レイヤーを捨てて routeId 昇順で返す。routeId 重複は throw */
export function normalizeRoutePages(data: unknown): RoutePageRecord[] {
    const source = data as { records?: unknown } | null | undefined;
    if (!source || !Array.isArray(source.records)) {
        return [];
    }

    const seen = new Set<string>();
    const records: RoutePageRecord[] = [];
    for (const raw of source.records as Array<Partial<RoutePageRecord> | null | undefined>) {
        const layer = raw?.layer && normalizeRouteLayer(raw.layer);
        if (!raw || !isRoutePageLayer(layer)) continue;
        const routeId = String(raw.routeId ?? '');
        if (!routeId) {
            throw new Error('routePages: routeId が空のレコードがあります');
        }
        if (seen.has(routeId)) {
            throw new Error(`routePages: routeId が重複しています: ${routeId}`);
        }
        seen.add(routeId);
        records.push({ ...raw, routeId, layer, ports: Array.isArray(raw.ports) ? raw.ports : [] });
    }
    return records.sort((first, second) => compareRouteIds(first.routeId, second.routeId));
}

export function buildRouteDetailPath(routeId: string): string {
    return `/route/${encodeURIComponent(routeId)}/`;
}

export function getVehicleLabels(record: RoutePageRecord): string[] {
    const labels: string[] = [];
    if (record.car === 1) labels.push('自動車');
    if (record.bike === 1) labels.push('バイク');
    if (record.bicycle === 1) labels.push('自転車');
    return labels;
}

/** 紹介文を段落ごとに分ける（空行区切り。段落の中の改行は残す） */
export function splitDescription(description: string | undefined): string[] {
    return (description ?? '').split(/\r?\n(?:[ \t]*\r?\n)+/).map((paragraph) => paragraph.trim()).filter(Boolean);
}

/** 乗船時間を区間ごとに分ける（「、」で分け、括弧の中の「、」では分けない） */
export function splitDurationInfo(durationInfo: string | undefined): string[] {
    if (!durationInfo) return [];
    const parts: string[] = [];
    let depth = 0;
    let current = '';
    for (const char of durationInfo) {
        if (char === '（' || char === '(') depth += 1;
        if ((char === '）' || char === ')') && depth > 0) depth -= 1;
        if (char === '、' && depth === 0) {
            parts.push(current);
            current = '';
            continue;
        }
        current += char;
    }
    parts.push(current);
    return parts.map((part) => part.trim()).filter(Boolean);
}

/** href に入れてよい Wikipedia 記事だけ返す（https の *.wikipedia.org に限る） */
export function getWikipediaLinks(record: Pick<RoutePageRecord, 'wikipedia'>): WikipediaLink[] {
    if (!Array.isArray(record.wikipedia)) return [];
    return record.wikipedia.filter((link): link is WikipediaLink => {
        if (!link || typeof link.title !== 'string' || !link.title || typeof link.url !== 'string') return false;
        try {
            const url = new URL(link.url);
            return url.protocol === 'https:' && url.hostname.endsWith('.wikipedia.org');
        } catch {
            return false;
        }
    });
}

/** 同じ事業者の他航路（routeId 昇順・最大 10 件） */
export function getRelatedRoutes(record: RoutePageRecord, all: RoutePageRecord[]): RoutePageRecord[] {
    if (!record.businessName) return [];
    return all
        .filter((other) => other.routeId !== record.routeId && other.businessName === record.businessName)
        .sort((first, second) => compareRouteIds(first.routeId, second.routeId))
        .slice(0, 10);
}
