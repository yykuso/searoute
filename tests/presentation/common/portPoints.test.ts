import { describe, expect, it } from 'vitest';
import { portMapPadding, portPointLabels, transformPortMapRequest } from '../../../src/presentation/common/portPoints';

describe('地図の共通設定', () => {
    it('狭い地図では著作権表示が 2 行になる分、下の余白を広げる', () => {
        expect(portMapPadding(366).bottom).toBeGreaterThan(portMapPadding(936).bottom as number);
    });

    it('配信元に無い太字の文字データだけ Medium に読み替える', () => {
        const base = 'https://example.com/fonts';
        expect(transformPortMapRequest(`${base}/Noto Sans Bold/0-255.pbf`).url).toBe(`${base}/Noto%20Sans%20Medium/0-255.pbf`);
        expect(transformPortMapRequest(`${base}/Noto Sans Regular/0-255.pbf`).url).toBe(`${base}/Noto Sans Regular/0-255.pbf`);
    });
});

describe('portPointLabels', () => {
    it('近くに並ぶ同じ名前の港は 1 つだけ名前を出し、地名の乗り場を優先する', () => {
        expect(portPointLabels([
            { name: '高松', lon: 134.05, lat: 34.355 },
            { name: '女木', lon: 134.05, lat: 34.39 },
            { name: '高松', lon: 134.07, lat: 34.355, here: true },
        ])).toEqual(['', '女木', '高松']);
    });

    it('同じ名前でも離れた別の港は両方に出す', () => {
        expect(portPointLabels([
            { name: '黒島', lon: 124.01, lat: 24.25 },
            { name: '黒島', lon: 124.4, lat: 24.25 },
        ])).toEqual(['黒島', '黒島']);
    });
});
