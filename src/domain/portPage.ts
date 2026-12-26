/**
 * 港ページ（/port/・/port/<placeId>/）用のデータ型と純関数
 * データは searoute-pmtiles の lightweight/portPages.json（地名・乗り場・発着する航路）。航路名などは routePages.json を routeId で引く
 */
import { buildRouteDetailPath, normalizeRouteLayer } from './routePage';
import type { RoutePageLayer, RoutePageRecord } from './routePage';

export interface PortPlace {
    placeId: string;
    name: string;
    kind: 'island' | 'town';
    /** 都道府県コード（2 桁）。海外は国コード（KR など） */
    region: string;
    /** 港一覧に載せる（代表的な港・島） */
    featured: boolean;
    /** 港ページがある（日本の地名で、航路 2 本以上か港一覧に載せるもの） */
    hasPage: boolean;
    routeIds: string[];
}

export interface PortPier {
    portId: string;
    name: string;
    lon: number;
    lat: number;
    /** 乗り場の案内（分かりにくい乗り場だけ） */
    guide?: string;
}

export interface PortPageRoute {
    routeId: string;
    layer: RoutePageLayer;
    /** この地名の乗り場 */
    portIds: string[];
    /** 行き先の地名 */
    dests: string[];
}

export interface PortPageRecord {
    placeId: string;
    ports: PortPier[];
    routes: PortPageRoute[];
    /** 行き先の乗り場（地図に表示する） */
    destPorts: PortPier[];
}

export interface PortPagesData {
    places: PortPlace[];
    pages: PortPageRecord[];
}

const PREFECTURES = [
    '', '北海道', '青森県', '岩手県', '宮城県', '秋田県', '山形県', '福島県', '茨城県', '栃木県', '群馬県', '埼玉県', '千葉県', '東京都', '神奈川県',
    '新潟県', '富山県', '石川県', '福井県', '山梨県', '長野県', '岐阜県', '静岡県', '愛知県', '三重県', '滋賀県', '京都府', '大阪府', '兵庫県', '奈良県',
    '和歌山県', '鳥取県', '島根県', '岡山県', '広島県', '山口県', '徳島県', '香川県', '愛媛県', '高知県', '福岡県', '佐賀県', '長崎県', '熊本県', '大分県',
    '宮崎県', '鹿児島県', '沖縄県',
];
const COUNTRIES: Record<string, string> = {
    BO: 'ボリビア', BS: 'バハマ', IN: 'インド', LA: 'ラオス', LK: 'スリランカ', PY: 'パラグアイ', TK: 'トケラウ',
    RO: 'ルーマニア', VN: 'ベトナム', KH: 'カンボジア', PF: 'フランス領ポリネシア', PN: 'ピトケアン諸島', CL: 'チリ', SV: 'エルサルバドル', NI: 'ニカラグア',
    BN: 'ブルネイ', CF: '中央アフリカ', SH: 'セントヘレナ・アセンション・トリスタンダクーニャ', CD: 'コンゴ民主共和国', CG: 'コンゴ共和国', MR: 'モーリタニア', SN: 'セネガル', TZ: 'タンザニア', KZ: 'カザフスタン', ZA: '南アフリカ', NA: 'ナミビア',
    KR: '韓国', CN: '中国', TW: '台湾', RU: 'ロシア', HK: '香港', MO: 'マカオ',
    SG: 'シンガポール', MY: 'マレーシア', ID: 'インドネシア', TH: 'タイ', PH: 'フィリピン', GB: 'イギリス',
    IE: 'アイルランド', IM: 'マン島', JE: 'ジャージー', GG: 'ガーンジー', FR: 'フランス', ES: 'スペイン',
    PT: 'ポルトガル', NL: 'オランダ', DE: 'ドイツ', PL: 'ポーランド', DK: 'デンマーク', SE: 'スウェーデン',
    NO: 'ノルウェー', FI: 'フィンランド', EE: 'エストニア', LV: 'ラトビア', LT: 'リトアニア', FO: 'フェロー諸島',
    IS: 'アイスランド', IT: 'イタリア', MT: 'マルタ', SI: 'スロベニア', HR: 'クロアチア', AL: 'アルバニア',
    GR: 'ギリシャ', CY: 'キプロス', TR: 'トルコ', BG: 'ブルガリア', GE: 'ジョージア', MA: 'モロッコ',
    DZ: 'アルジェリア', TN: 'チュニジア', EG: 'エジプト', JO: 'ヨルダン', AZ: 'アゼルバイジャン', TM: 'トルクメニスタン',
    KM: 'コモロ', YT: 'マヨット', WS: 'サモア', AS: 'アメリカ領サモア', US: 'アメリカ', CA: 'カナダ',
    MX: 'メキシコ', BZ: 'ベリーズ', PM: 'サンピエール・ミクロン', GP: 'グアドループ', DM: 'ドミニカ国', MQ: 'マルティニーク',
    LC: 'セントルシア', SX: 'シント・マールテン', MF: 'サン・マルタン', BL: 'サン・バルテルミー', AI: 'アンギラ', BQ: 'カリブ・オランダ',
    KN: 'セントクリストファー・ネービス', VG: 'イギリス領ヴァージン諸島', VI: 'アメリカ領ヴァージン諸島', DO: 'ドミニカ共和国', PR: 'プエルトリコ', AR: 'アルゼンチン',
    UY: 'ウルグアイ', BR: 'ブラジル', GF: 'フランス領ギアナ', SR: 'スリナム', GY: 'ガイアナ',
    AD: 'アンドラ', AE: 'アラブ首長国連邦', AF: 'アフガニスタン', AG: 'アンティグア・バーブーダ', AM: 'アルメニア', AO: 'アンゴラ', AT: 'オーストリア',
    AU: 'オーストラリア', AW: 'アルバ', AX: 'オーランド諸島', BA: 'ボスニア・ヘルツェゴビナ', BB: 'バルバドス', BD: 'バングラデシュ', BE: 'ベルギー',
    BF: 'ブルキナファソ', BH: 'バーレーン', BI: 'ブルンジ', BJ: 'ベナン', BM: 'バミューダ', BT: 'ブータン', BW: 'ボツワナ',
    BY: 'ベラルーシ', CC: 'ココス諸島', CH: 'スイス', CI: 'コートジボワール', CK: 'クック諸島', CM: 'カメルーン', CO: 'コロンビア',
    CR: 'コスタリカ', CU: 'キューバ', CV: 'カーボベルデ', CW: 'キュラソー', CX: 'クリスマス島', CZ: 'チェコ', DJ: 'ジブチ',
    EC: 'エクアドル', EH: '西サハラ', ER: 'エリトリア', ET: 'エチオピア', FJ: 'フィジー', FK: 'フォークランド諸島', FM: 'ミクロネシア連邦',
    GA: 'ガボン', GD: 'グレナダ', GH: 'ガーナ', GI: 'ジブラルタル', GL: 'グリーンランド', GM: 'ガンビア', GN: 'ギニア',
    GQ: '赤道ギニア', GT: 'グアテマラ', GU: 'グアム', GW: 'ギニアビサウ', HN: 'ホンジュラス', HT: 'ハイチ', HU: 'ハンガリー',
    IL: 'イスラエル', IO: 'イギリス領インド洋地域', IQ: 'イラク', IR: 'イラン', JM: 'ジャマイカ', JP: '日本', KE: 'ケニア',
    KG: 'キルギス', KI: 'キリバス', KP: '北朝鮮', KW: 'クウェート', KY: 'ケイマン諸島', LB: 'レバノン', LI: 'リヒテンシュタイン',
    LR: 'リベリア', LS: 'レソト', LU: 'ルクセンブルク', LY: 'リビア', MC: 'モナコ', MD: 'モルドバ', ME: 'モンテネグロ',
    MG: 'マダガスカル', MH: 'マーシャル諸島', MK: '北マケドニア', ML: 'マリ', MM: 'ミャンマー', MN: 'モンゴル', MP: '北マリアナ諸島',
    MS: 'モントセラト', MU: 'モーリシャス', MV: 'モルディブ', MW: 'マラウイ', MZ: 'モザンビーク', NC: 'ニューカレドニア', NE: 'ニジェール',
    NF: 'ノーフォーク島', NG: 'ナイジェリア', NP: 'ネパール', NR: 'ナウル', NU: 'ニウエ', NZ: 'ニュージーランド', OM: 'オマーン',
    PA: 'パナマ', PE: 'ペルー', PG: 'パプアニューギニア', PK: 'パキスタン', PS: 'パレスチナ自治区', PW: 'パラオ', QA: 'カタール',
    RE: 'レユニオン', RS: 'セルビア', RW: 'ルワンダ', SA: 'サウジアラビア', SB: 'ソロモン諸島', SC: 'セーシェル', SD: 'スーダン',
    SJ: 'スヴァールバル諸島', SK: 'スロバキア', SL: 'シエラレオネ', SM: 'サンマリノ', SO: 'ソマリア', SS: '南スーダン', ST: 'サントメ・プリンシペ',
    SY: 'シリア', SZ: 'エスワティニ', TC: 'タークス・カイコス諸島', TD: 'チャド', TG: 'トーゴ', TJ: 'タジキスタン', TL: '東ティモール',
    TO: 'トンガ', TT: 'トリニダード・トバゴ', TV: 'ツバル', UA: 'ウクライナ', UG: 'ウガンダ', UM: 'アメリカ領の小さな離島', UZ: 'ウズベキスタン',
    VA: 'バチカン市国', VC: 'セントビンセント・グレナディーン', VE: 'ベネズエラ', VU: 'バヌアツ', WF: 'ウォリス・フツナ', YE: 'イエメン', ZM: 'ザンビア',
    ZW: 'ジンバブエ',
};

/** 港ページの URL に使える地名 ID（ローマ字・数字・ハイフン。仮の TODO- などは除く） */
const PLACE_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isJapanRegion(region: string): boolean {
    return /^\d{2}$/.test(region) && Number(region) >= 1 && Number(region) <= 47;
}

/** 都道府県名（海外は国名） */
export function regionLabel(region: string): string {
    return isJapanRegion(region) ? PREFECTURES[Number(region)] : COUNTRIES[region] ?? region;
}

export function buildPortPagePath(placeId: string): string {
    return `/port/${encodeURIComponent(placeId)}/`;
}

const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

function toPier(raw: unknown): PortPier | null {
    const pier = raw as Partial<PortPier> | null | undefined;
    if (!pier || typeof pier.portId !== 'string' || typeof pier.name !== 'string' || !isFiniteNumber(pier.lon) || !isFiniteNumber(pier.lat)) return null;
    return { portId: pier.portId, name: pier.name, lon: pier.lon, lat: pier.lat, ...(typeof pier.guide === 'string' && pier.guide ? { guide: pier.guide } : {}) };
}

const isPier = (pier: PortPier | null): pier is PortPier => pier !== null;

/**
 * portPages.json を読む。港ページは日本の地名で ID が正式なものだけに作る（海外・仮 ID の地名はページなし扱い）
 * 地名 ID の重複は throw（URL が衝突するため）
 */
export function normalizePortPages(data: unknown): PortPagesData {
    const source = data as { places?: unknown; pages?: unknown } | null | undefined;
    if (!source || !Array.isArray(source.places) || !Array.isArray(source.pages)) return { places: [], pages: [] };

    const places: PortPlace[] = [];
    const seen = new Set<string>();
    for (const raw of source.places as Array<Partial<PortPlace> | null | undefined>) {
        if (!raw || typeof raw.placeId !== 'string' || typeof raw.name !== 'string' || typeof raw.region !== 'string') continue;
        if (seen.has(raw.placeId)) throw new Error(`portPages: placeId が重複しています: ${raw.placeId}`);
        seen.add(raw.placeId);
        const canHavePage = isJapanRegion(raw.region) && PLACE_ID_PATTERN.test(raw.placeId);
        places.push({
            placeId: raw.placeId,
            name: raw.name,
            kind: raw.kind === 'island' ? 'island' : 'town',
            region: raw.region,
            featured: canHavePage && raw.featured === true,
            hasPage: canHavePage && raw.hasPage === true,
            routeIds: Array.isArray(raw.routeIds) ? raw.routeIds.map(String) : [],
        });
    }

    const withPage = new Set(places.filter((place) => place.hasPage).map((place) => place.placeId));
    const pages: PortPageRecord[] = [];
    for (const raw of source.pages as Array<Partial<PortPageRecord> | null | undefined>) {
        if (!raw || typeof raw.placeId !== 'string' || !withPage.has(raw.placeId)) continue;
        pages.push({
            placeId: raw.placeId,
            ports: (raw.ports ?? []).map(toPier).filter(isPier),
            routes: (raw.routes ?? []).map((route) => ({
                routeId: String(route.routeId),
                layer: normalizeRouteLayer(route.layer) as RoutePageLayer,
                portIds: Array.isArray(route.portIds) ? route.portIds : [],
                dests: Array.isArray(route.dests) ? route.dests : [],
            })),
            destPorts: (raw.destPorts ?? []).map(toPier).filter(isPier),
        });
    }
    // ページのデータがない地名はページなしに戻す（リンク切れを防ぐ）
    const pageIds = new Set(pages.map((page) => page.placeId));
    for (const place of places) {
        if (place.hasPage && !pageIds.has(place.placeId)) {
            place.hasPage = false;
            place.featured = false;
        }
    }
    return { places, pages };
}

/** 地名へのリンク先：港ページがあればそこ、航路が 1 本だけならその航路詳細ページ、どちらでもなければ null */
export function placeHref(place: PortPlace, routeIds: ReadonlySet<string>): string | null {
    if (place.hasPage) return buildPortPagePath(place.placeId);
    if (place.routeIds.length === 1 && routeIds.has(place.routeIds[0])) return buildRouteDetailPath(place.routeIds[0]);
    return null;
}

/** 航路が発着する地名のうち港ページがあるもの（航路詳細ページから港ページへリンクする） */
export function getPortPagePlaces(routeId: string, places: readonly PortPlace[]): PortPlace[] {
    return places.filter((place) => place.hasPage && place.routeIds.includes(routeId));
}

export interface PortListPrefecture {
    region: string;
    label: string;
    places: PortPlace[];
}

export interface PortListGroup {
    /** 地方 ID（ページ内リンク #area-<id> に使う） */
    area: string;
    label: string;
    prefectures: PortListPrefecture[];
}

/** 8 地方区分（三重県は近畿、沖縄県は九州・沖縄）。last はその地方の最後の都道府県コード */
const AREAS = [
    { area: 'hokkaido', label: '北海道', last: 1 },
    { area: 'tohoku', label: '東北', last: 7 },
    { area: 'kanto', label: '関東', last: 14 },
    { area: 'chubu', label: '中部', last: 23 },
    { area: 'kinki', label: '近畿', last: 30 },
    { area: 'chugoku', label: '中国', last: 35 },
    { area: 'shikoku', label: '四国', last: 39 },
    { area: 'kyushu', label: '九州・沖縄', last: 47 },
];

/** 港一覧：港一覧に載せる地名を 8 地方 → 都道府県順にまとめ、同じ都道府県の中は航路の多い順に並べる（日本の地名だけ） */
export function groupFeaturedPlaces(places: PortPlace[]): PortListGroup[] {
    const byRegion = new Map<string, PortPlace[]>();
    for (const place of places) {
        if (!place.featured || !isJapanRegion(place.region)) continue;
        byRegion.set(place.region, [...(byRegion.get(place.region) ?? []), place]);
    }
    const prefectures: PortListPrefecture[] = [...byRegion]
        .sort(([first], [second]) => first.localeCompare(second))
        .map(([region, items]) => ({
            region,
            label: regionLabel(region),
            places: items.sort((first, second) => second.routeIds.length - first.routeIds.length || first.name.localeCompare(second.name, 'ja')),
        }));
    return AREAS
        .map(({ area, label, last }, index) => {
            const first = index === 0 ? 1 : AREAS[index - 1].last + 1;
            return { area, label, prefectures: prefectures.filter((pref) => Number(pref.region) >= first && Number(pref.region) <= last) };
        })
        .filter((group) => group.prefectures.length > 0);
}

export interface PortPageRouteView {
    route: PortPageRoute;
    record: RoutePageRecord;
    /** この地名の乗り場名 */
    pierNames: string[];
    /** 行き先の地名 */
    dests: PortPlace[];
}

export interface PortDestinationView {
    place: PortPlace;
    /** その地名へ行ける航路の数 */
    count: number;
    href: string | null;
}

export interface PortPageView {
    place: PortPlace;
    page: PortPageRecord;
    routes: PortPageRouteView[];
    destinations: PortDestinationView[];
    /** 同じ地名に戻る周遊・遊覧の航路の数 */
    loopCount: number;
}

/** 航路の並び：通常運航を先、季節運航・運休中を後ろに。同じなら運航頻度の高い順、routeId 順 */
function routeOrder(first: PortPageRouteView, second: PortPageRouteView): number {
    const noted = (view: PortPageRouteView) => (view.record.note ? 1 : 0);
    return noted(first) - noted(second)
        || (second.record.freq ?? 0) - (first.record.freq ?? 0)
        || first.route.routeId.localeCompare(second.route.routeId, 'en', { numeric: true });
}

/** 港ページの表示内容。航路詳細ページのない航路（routePages にない）は出さない */
export function buildPortPageView(page: PortPageRecord, data: PortPagesData, routePages: RoutePageRecord[]): PortPageView | null {
    const placeById = new Map(data.places.map((place) => [place.placeId, place]));
    const place = placeById.get(page.placeId);
    if (!place) return null;
    const recordById = new Map(routePages.map((record) => [record.routeId, record]));
    const routeIds = new Set(recordById.keys());
    const pierById = new Map(page.ports.map((pier) => [pier.portId, pier]));

    const routes: PortPageRouteView[] = [];
    for (const route of page.routes) {
        const record = recordById.get(route.routeId);
        if (!record) continue;
        routes.push({
            route,
            record,
            pierNames: route.portIds.map((id) => pierById.get(id)?.name).filter((name): name is string => Boolean(name)),
            dests: route.dests.map((id) => placeById.get(id)).filter((dest): dest is PortPlace => Boolean(dest)),
        });
    }
    routes.sort(routeOrder);

    const counts = new Map<string, number>();
    for (const view of routes) {
        for (const dest of view.dests) counts.set(dest.placeId, (counts.get(dest.placeId) ?? 0) + 1);
    }
    const destinations = [...counts]
        .map(([placeId, count]) => {
            const dest = placeById.get(placeId) as PortPlace;
            return { place: dest, count, href: placeHref(dest, routeIds) };
        })
        .sort((first, second) => second.count - first.count || first.place.name.localeCompare(second.place.name, 'ja'));

    return { place, page, routes, destinations, loopCount: routes.filter((view) => view.dests.length === 0).length };
}
