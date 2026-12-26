import { describe, expect, it } from 'vitest';
import { groupCountriesByRegion, normalizeOverseasCountries } from '../../src/domain/overseasCountry';

describe('normalizeOverseasCountries', () => {
    it('形の正しい国だけを残す', () => {
        const korea = { country: 'KR', bbox: [124, 33, 132, 38] };
        expect(normalizeOverseasCountries({ records: [korea, null, { country: 'kr', bbox: [1, 2, 3, 4] }, { country: 'TW', bbox: [1, 2, 3] }, { country: 'TW', bbox: [1, 2, 3, null] }] })).toEqual([korea]);
        expect(normalizeOverseasCountries(null)).toEqual([]);
    });
});

describe('groupCountriesByRegion', () => {
    it('国のある地域だけを、決まった順に返す', () => {
        const country = (code: string) => ({ country: code, bbox: [0, 0, 1, 1] as [number, number, number, number] });
        expect(groupCountriesByRegion(['NZ', 'KR', 'TW'].map(country)).map(({ region, countries }) => [region, countries.map((item) => item.country)]))
            .toEqual([['asia', ['KR', 'TW']], ['oceania', ['NZ']]]);
    });
});
