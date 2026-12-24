import { describe, expect, it } from 'vitest';
import { regionLabel } from '../../src/domain/portPage';
import { WORLD_REGION_CODES, WORLD_REGION_LABELS, worldRegionOf } from '../../src/domain/worldRegion';

describe('worldRegion', () => {
    it('迷う国と領土の地域', () => {
        expect(['TR', 'RU', 'CY', 'NC', 'GL', 'PR', 'RE', 'ZZ'].map(worldRegionOf))
            .toEqual(['asia', 'asia', 'europe', 'oceania', 'north-america', 'latin-america', 'africa', 'other']);
    });

    it('国コードは 1 つの地域にだけあり、どれも日本語の名前を持つ', () => {
        const codes = Object.values(WORLD_REGION_CODES).flat();
        expect(new Set(codes).size).toBe(codes.length);
        expect(codes.filter((code) => regionLabel(code) === code)).toEqual([]);
        expect(Object.keys(WORLD_REGION_LABELS)).toEqual(['asia', 'oceania', 'europe', 'north-america', 'latin-america', 'africa', 'other']);
    });
});
