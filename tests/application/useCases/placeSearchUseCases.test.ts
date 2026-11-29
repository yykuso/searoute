import { describe, expect, it, vi } from 'vitest';
import {
    createPlaceSearch,
    createRouteSearch,
    getRouteSearchTarget,
    normalizeSearchText,
} from '../../../src/application/useCases/placeSearchUseCases';
import type { GeocoderFeature } from '../../../src/application/ports';
import type { RouteRow } from '../../../src/domain/route';

const SOURCES = [
    { sourceId: 'geojson_sea_route', dataPath: 'domestic.json' },
    { sourceId: 'geojson_international_sea_route', dataPath: 'international.json' },
];

const ROWS: Record<string, RouteRow[]> = {
    'domestic.json': [
        { routeId: '10101', businessName: 'ハートランドフェリー', routeName: '稚内～利礼島（鴛泊）～礼文（香深）', shipName: 'アマポーラ宗谷' },
        { routeId: '20202', businessName: '東海汽船', routeName: '東京～大島', shipName: 'さるびあ丸' },
    ],
    'international.json': [
        { routeId: '90001', businessName: 'カメリアライン', routeName: '博多～釜山', shipName: 'New Camellia' },
    ],
};

function createRepository() {
    return { loadRouteRows: vi.fn(async (dataPath: string) => ROWS[dataPath] ?? []) };
}

describe('normalizeSearchText', () => {
    it('全角半角・大文字小文字・空白の違いを無視する', () => {
        expect(normalizeSearchText(' ＮＥＷ　Camellia ')).toBe('newcamellia');
    });
});

describe('createRouteSearch', () => {
    it('航路名・事業者名・船名のいずれかに一致した航路を返す', async () => {
        const routeSearch = createRouteSearch({ repository: createRepository(), sources: SOURCES });

        expect((await routeSearch.search('礼文')).map((hit) => hit.routeId)).toEqual(['10101']);
        expect((await routeSearch.search('東海汽船')).map((hit) => hit.routeId)).toEqual(['20202']);
        expect((await routeSearch.search('new camellia')).map((hit) => hit.routeId)).toEqual(['90001']);
    });

    it('一致した航路に sourceId と表示用の名前を付ける', async () => {
        const routeSearch = createRouteSearch({ repository: createRepository(), sources: SOURCES });

        expect(await routeSearch.search('釜山')).toEqual([{
            routeId: '90001',
            sourceId: 'geojson_international_sea_route',
            routeName: '博多～釜山',
            businessName: 'カメリアライン',
        }]);
    });

    it('空の検索語では何も返さず、データも読み込まない', async () => {
        const repository = createRepository();
        const routeSearch = createRouteSearch({ repository, sources: SOURCES });

        expect(await routeSearch.search('  ')).toEqual([]);
        expect(repository.loadRouteRows).not.toHaveBeenCalled();
    });

    it('データは最初の検索で1回だけ読み込む', async () => {
        const repository = createRepository();
        const routeSearch = createRouteSearch({ repository, sources: SOURCES });

        await routeSearch.search('東京');
        await routeSearch.search('釜山');

        expect(repository.loadRouteRows).toHaveBeenCalledTimes(SOURCES.length);
    });

    it('件数の上限を超えた分は返さない', async () => {
        const routeSearch = createRouteSearch({ repository: createRepository(), sources: SOURCES, limit: 1 });

        expect(await routeSearch.search('～')).toHaveLength(1);
    });

    it('一部のデータが読めなくても、読めたデータから検索する', async () => {
        const repository = {
            loadRouteRows: vi.fn(async (dataPath: string) => {
                if (dataPath === 'international.json') throw new Error('network');
                return ROWS[dataPath];
            }),
        };
        const routeSearch = createRouteSearch({ repository, sources: SOURCES });

        expect((await routeSearch.search('大島')).map((hit) => hit.routeId)).toEqual(['20202']);
    });

    it('すべて読めなかったときは次の検索で読み直す', async () => {
        const repository = { loadRouteRows: vi.fn().mockRejectedValue(new Error('network')) };
        const routeSearch = createRouteSearch({ repository, sources: SOURCES });

        expect(await routeSearch.search('大島')).toEqual([]);
        repository.loadRouteRows.mockImplementation(async (dataPath: string) => ROWS[dataPath] ?? []);

        expect((await routeSearch.search('大島')).map((hit) => hit.routeId)).toEqual(['20202']);
    });
});

describe('createPlaceSearch', () => {
    const place: GeocoderFeature = {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [139, 35] },
        place_name: '東京都',
        properties: {},
        text: '東京都',
        place_type: ['place'],
        center: [139, 35],
    };

    it('航路の候補を地名の候補より先に並べる', async () => {
        const placeSearch = createPlaceSearch({
            routeSearch: createRouteSearch({ repository: createRepository(), sources: SOURCES }),
            geocoding: { forwardGeocode: vi.fn(async () => ({ features: [place] })) },
        });

        const { features } = await placeSearch.forwardGeocode('東京');

        expect(features.map((feature) => feature.place_name)).toEqual(['航路: 東京～大島（東海汽船）', '東京都']);
        expect(getRouteSearchTarget(features[0])).toEqual({ routeId: '20202', sourceId: 'geojson_sea_route' });
        expect(getRouteSearchTarget(features[1])).toBeNull();
    });

    it('地名の検索が失敗しても航路の候補は返す', async () => {
        const placeSearch = createPlaceSearch({
            routeSearch: createRouteSearch({ repository: createRepository(), sources: SOURCES }),
            geocoding: { forwardGeocode: vi.fn().mockRejectedValue(new Error('network')) },
        });

        const { features } = await placeSearch.forwardGeocode('大島');

        expect(features.map((feature) => feature.place_name)).toEqual(['航路: 東京～大島（東海汽船）']);
    });
});
