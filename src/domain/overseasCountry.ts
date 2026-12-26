/**
 * 海外の国内航路がある国（lightweight/overseasCountries.json）
 */
import { WORLD_REGION_LABELS, worldRegionOf } from './worldRegion';
import type { WorldRegion } from './worldRegion';

export interface OverseasCountry {
    /** ISO 3166-1 の 2 文字 */
    country: string;
    /** 地図に映す範囲 [西, 南, 東, 北]。国の中心部と近くの島に、航路のある離れた島を足したもの。経度 180 度をまたぐ国は東が 180 を超える */
    bbox: [number, number, number, number];
}

export interface OverseasRegion {
    region: WorldRegion;
    countries: OverseasCountry[];
}

/** 読み込んだ JSON から、形の正しい国だけを返す（並びは JSON のまま） */
export function normalizeOverseasCountries(data: unknown): OverseasCountry[] {
    const records = (data as { records?: unknown } | null | undefined)?.records;
    if (!Array.isArray(records)) return [];
    return (records as Array<Partial<OverseasCountry> | null>).flatMap((record) => {
        const { country, bbox } = record ?? {};
        const valid = typeof country === 'string' && /^[A-Z]{2}$/.test(country)
            && Array.isArray(bbox) && bbox.length === 4 && bbox.every(Number.isFinite);
        return valid ? [{ country, bbox }] : [];
    });
}

export function groupCountriesByRegion(countries: OverseasCountry[]): OverseasRegion[] {
    return (Object.keys(WORLD_REGION_LABELS) as WorldRegion[]).flatMap((region) => {
        const inRegion = countries.filter(({ country }) => worldRegionOf(country) === region);
        return inRegion.length > 0 ? [{ region, countries: inRegion }] : [];
    });
}

const COUNTRY_PARAM = 'overseas';

/** 地図をその国に合わせて開く URL */
export function buildOverseasMapPath(country: string): string {
    return `/?${COUNTRY_PARAM}=${country}`;
}

export function parseOverseasMapCountry(search: string): string | null {
    const country = new URLSearchParams(search).get(COUNTRY_PARAM);
    return country && /^[A-Z]{2}$/.test(country) ? country : null;
}
