import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { getMapStyle } from '../../../src/adapters/map/layerManager';
import { LAYERS_CONFIG } from '../../../src/config/layerConfig';

const read = (name: string) => JSON.parse(readFileSync(`public/style/${name}`, 'utf8'));

describe('白地図', () => {
    it('自作のスタイルを使い、前に保存した番号（22）でも開ける', () => {
        expect(LAYERS_CONFIG.base['白地図']).toEqual({ id: 22, name: '白地図' });
        expect(getMapStyle(22)).toBe('./style/blank-style.json');
    });

    it('標準の地図と同じ配信元・出典・フォントを使う', () => {
        const blank = read('blank-style.json');
        const standard = read('searoute-style.json');
        expect(blank.sources).toEqual(standard.sources);
        expect(blank.glyphs).toBe(standard.glyphs);
    });

    it('描くのは海・境界・国名だけ', () => {
        const layers = read('blank-style.json').layers as Array<Record<string, string>>;
        expect(layers.map((layer) => layer['source-layer'] ?? layer.type)).toEqual([
            'background', 'water', 'boundary', 'boundary', 'boundary', 'place',
        ]);
    });
});
