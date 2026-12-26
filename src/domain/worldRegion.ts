/**
 * 国・地域のコード（ISO 3166-1）を、一覧の見出しに使う 6 つの地域に分ける
 * - 国の航路を足すたびに直さなくて済むよう、はじめから全世界分を持つ
 * - 海外領土は場所で分ける。トルコとロシア（載せるのは極東）はアジア、メキシコと中米は中南米
 */
export type WorldRegion = 'asia' | 'oceania' | 'europe' | 'north-america' | 'latin-america' | 'africa' | 'other';

/** 見出しの文言。並びは一覧に出す順 */
export const WORLD_REGION_LABELS: Record<WorldRegion, string> = {
    asia: 'アジア',
    oceania: 'オセアニア',
    europe: 'ヨーロッパ',
    'north-america': '北アメリカ',
    'latin-america': '中南米',
    africa: 'アフリカ',
    other: 'その他',
};

export const WORLD_REGION_CODES: Record<Exclude<WorldRegion, 'other'>, string[]> = {
    asia: 'AE AF AM AZ BD BH BN BT CN GE HK ID IL IN IQ IR JO JP KG KH KP KR KW KZ LA LB LK MM MN MO MV MY NP OM PH PK PS QA RU SA SG SY TH TJ TL TM TR TW UZ VN YE'.split(' '),
    oceania: 'AS AU CC CK CX FJ FM GU KI MH MP NC NF NR NU NZ PF PG PN PW SB TK TO TV UM VU WF WS'.split(' '),
    europe: 'AD AL AT AX BA BE BG BY CH CY CZ DE DK EE ES FI FO FR GB GG GI GR HR HU IE IM IS IT JE LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS SE SI SJ SK SM UA VA'.split(' '),
    'north-america': 'BM CA GL PM US'.split(' '),
    'latin-america': 'AG AI AR AW BB BL BO BQ BR BS BZ CL CO CR CU CW DM DO EC FK GD GF GP GT GY HN HT JM KN KY LC MF MQ MS MX NI PA PE PR PY SR SV SX TC TT UY VC VE VG VI'.split(' '),
    africa: 'AO BF BI BJ BW CD CF CG CI CM CV DJ DZ EG EH ER ET GA GH GM GN GQ GW IO KE KM LR LS LY MA MG ML MR MU MW MZ NA NE NG RE RW SC SD SH SL SN SO SS ST SZ TD TG TN TZ UG YT ZA ZM ZW'.split(' '),
};

const REGION_BY_CODE = new Map(Object.entries(WORLD_REGION_CODES).flatMap(([region, codes]) => codes.map((code): [string, WorldRegion] => [code, region as WorldRegion])));

export function worldRegionOf(country: string): WorldRegion {
    return REGION_BY_CODE.get(country) ?? 'other';
}
