import { describe, expect, it } from 'vitest';
import { fitTitleFontSize, TITLE_FONT_SIZES } from '../../../src/presentation/map/fitTitle';

describe('fitTitleFontSize', () => {
    // 1 文字 = 文字サイズ px の幅とみなす
    const measure = (length: number) => (px: number) => length * px;

    it('1 行に入る最大の文字サイズを選ぶ', () => {
        expect(fitTitleFontSize(measure(10), 200)).toEqual({ px: 18, wrap: false });
        expect(fitTitleFontSize(measure(12), 200)).toEqual({ px: 16, wrap: false });
        expect(fitTitleFontSize(measure(14), 200)).toEqual({ px: 14, wrap: false });
    });

    it('最小でも入らなければ最小サイズで折り返す', () => {
        expect(fitTitleFontSize(measure(20), 200)).toEqual({ px: 14, wrap: true });
    });

    it('幅が測れない（0）ときは既定のまま', () => {
        expect(fitTitleFontSize(measure(20), 0)).toEqual({ px: TITLE_FONT_SIZES[0], wrap: true });
    });
});
