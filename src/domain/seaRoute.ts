/** 航路フィーチャーのプロパティ（PMTiles / lightweight JSON） */
export interface RouteProperties {
    routeId?: string | number;
    lineId?: string | number;
    routeName?: string;
    businessName?: string;
    portName1?: string;
    portName2?: string;
    color?: string;
    url?: string;
    freqInfo?: string;
    info?: string;
    shipName?: string;
    note?: string | null;
    car?: string | number | null;
    bike?: string | number | null;
    bicycle?: string | number | null;
    [key: string]: unknown;
}

/** 航路ID単位の詳細JSON */
export interface RouteDetails {
    url?: string;
    freqInfo?: string;
    info?: string;
    shipName?: string;
    /** 乗船時間（区間・船種で違うものは「、」区切り） */
    durationInfo?: string;
    /** 事業者・航路・島の Wikipedia 記事 */
    wikipedia?: Array<{ title: string; url: string }>;
    /** 運航状況（season: 季節運航 / suspend: 運休） */
    note?: string;
    bbox?: number[];
    [key: string]: unknown;
}

/**
 * 観光周遊船の点のプロパティ（seaRoute_cruise.geojson）
 * ドロワーに出す詳細も点に持つ（タップ時に details を読みに行かない）。入れ子は JSON 文字列
 */
export interface CruiseProperties {
    cruiseId: string;
    businessName: string;
    cruiseName: string;
    portId: string;
    color?: string;
    water?: string;
    url?: string;
    season?: string;
    shipName?: string;
    info?: string;
    /** CruiseCourse[] の JSON */
    courses?: string;
    /** { title, url }[] の JSON */
    wikipedia?: string;
}

/** 観光周遊船のコース（details/seaRoute_cruise/<cruiseId>.json の courses） */
export interface CruiseCourse {
    name: string;
    durationInfo?: string;
    fare?: string;
    spots?: string[];
    season?: string;
}

/** 観光周遊船の詳細（details/seaRoute_cruise/<cruiseId>.json） */
export interface CruiseDetails {
    businessName?: string;
    cruiseName?: string;
    portId?: string;
    water?: 'sea' | 'lake' | 'river';
    url?: string;
    season?: string;
    courses?: CruiseCourse[];
    shipName?: string;
    info?: string;
    wikipedia?: { title: string; url: string }[];
    lastChecked?: string;
}

function parseJsonArray<T>(value: unknown): T[] {
    if (typeof value !== 'string') return [];
    try {
        const parsed: unknown = JSON.parse(value);
        return Array.isArray(parsed) ? parsed as T[] : [];
    } catch {
        return [];
    }
}

/** 点のプロパティからドロワー用の詳細を作る */
export function cruiseDetailsFromProperties(properties: CruiseProperties): CruiseDetails {
    const details: CruiseDetails = {
        courses: parseJsonArray<CruiseCourse>(properties.courses),
        wikipedia: parseJsonArray<{ title: string; url: string }>(properties.wikipedia),
    };
    if (properties.water === 'sea' || properties.water === 'lake' || properties.water === 'river') details.water = properties.water;
    for (const key of ['url', 'season', 'shipName', 'info'] as const) {
        const value = properties[key];
        if (typeof value === 'string' && value) details[key] = value;
    }
    return details;
}

/** 乗り場ごとにまとめた観光周遊船の点（地図のピン） */
export interface CruisePinProperties {
    portId: string;
    /** 地図に出す名前（港の名前。分からなければ空） */
    portName: string;
}

/**
 * 観光周遊船を乗り場（portId）ごとにまとめる。同じ乗り場の周遊船は座標が同じで、点のままだと 1 件しか押せないため
 */
export function groupCruisesByPort(features: Array<{ properties: CruiseProperties; geometry: { coordinates: number[] } }>, portNames: ReadonlyMap<string | undefined, string>): {
    pins: Array<{ properties: CruisePinProperties; coordinates: [number, number] }>;
    cruisesByPort: Map<string, CruiseProperties[]>;
} {
    const cruisesByPort = new Map<string, CruiseProperties[]>();
    const coordinatesByPort = new Map<string, [number, number]>();
    for (const { properties, geometry } of features) {
        const cruises = cruisesByPort.get(properties.portId);
        if (cruises) {
            cruises.push(properties);
        } else {
            cruisesByPort.set(properties.portId, [properties]);
            coordinatesByPort.set(properties.portId, [geometry.coordinates[0], geometry.coordinates[1]]);
        }
    }
    const pins = [...cruisesByPort.keys()].map((portId) => ({
        properties: { portId, portName: portNames.get(portId) ?? '' },
        coordinates: coordinatesByPort.get(portId) as [number, number],
    }));
    return { pins, cruisesByPort };
}

/** 港湾フィーチャーのプロパティ */
export interface PortProperties {
    Name?: string;
    portName?: string;
    info?: string;
    portId?: string;
    placeId?: string;
    /** 乗り場の案内 */
    guide?: string;
    /** 発着する航路 */
    routes?: PortRoute[];
    [key: string]: unknown;
}

/** 乗り場を発着する航路（portData.geojson） */
export interface PortRoute {
    routeId: string;
    /** pmtiles のレイヤー名（seaRoute / seaRoute_limited など） */
    layer: string;
    routeName?: string;
    /** 行き先の placeId */
    dests: string[];
}

export interface GeoJsonFeature<P = Record<string, unknown>> {
    type: 'Feature';
    id?: string | number;
    properties: P;
    geometry: { type: string; coordinates: unknown } | null;
}

export interface GeoJsonFeatureCollection<P = Record<string, unknown>> {
    type: 'FeatureCollection';
    features: Array<GeoJsonFeature<P>>;
}

/** 港データ（portData.geojson）。places は placeId → 地名・港ページの有無 */
export interface PortCollection extends GeoJsonFeatureCollection<PortProperties> {
    places?: Record<string, { name: string; hasPage?: boolean }>;
}

export interface BusinessNameParts {
    primary: string;
    secondary: string;
}

/**
 * 事業者名を主要部分と副要素に分割
 * 例: "会社名（子会社名）" → { primary: '会社名', secondary: '子会社名' }
 */
export function splitBusinessName(value: string | null | undefined): BusinessNameParts {
    const businessName = value || 'N/A';
    if (!businessName.includes('（')) {
        return {
            primary: businessName,
            secondary: '',
        };
    }

    const parts = businessName.split('（');
    return {
        primary: parts[0],
        secondary: (parts[1] || '').replace('）', ''),
    };
}

/** 港湾名（Name / portName）を取得する */
export function getPortName(properties: PortProperties): string {
    return properties.Name || properties.portName || 'N/A';
}

/** 「港」「桟橋」を含まない港湾名には「港」を付けて Google マップ検索 URL を作る */
export function buildPortGoogleMapsUrl(portName: string): string {
    const searchPortName = (portName.includes('港') || portName.includes('桟橋')) ? portName : `${portName}港`;
    return `https://www.google.com/maps/search/${encodeURIComponent(searchPortName)}`;
}

export interface CarriageSummary {
    /** 航送可能な種別のラベル */
    available: string[];
    /** 値が1件以上あり、すべて不可 */
    allUnavailable: boolean;
}

/** 自動車・バイク・自転車の航送可否を集計する */
export function summarizeCarriage(properties: Pick<RouteProperties, 'car' | 'bike' | 'bicycle'>): CarriageSummary {
    const carrierItems: Record<string, unknown> = {
        '自動車': properties.car,
        'バイク': properties.bike,
        '自転車': properties.bicycle,
    };
    const carriageEntries = Object.entries(carrierItems)
        .filter(([, value]) => value !== undefined && value !== null && value !== '')
        .map(([label, value]) => {
            const isAvailable = value === '1' || value === 1;
            return { label, isAvailable };
        });
    return {
        available: carriageEntries.filter(({ isAvailable }) => isAvailable).map(({ label }) => label),
        allUnavailable: carriageEntries.length > 0 && carriageEntries.every(({ isAvailable }) => !isAvailable),
    };
}

/** 座標を小数5桁の文字列に整形する */
export function formatCoordinate(lat: number | string, lng: number | string): { lat: string; lng: string } {
    return {
        lat: Number(lat).toFixed(5),
        lng: Number(lng).toFixed(5),
    };
}
