import { describe, expect, it } from 'vitest';
import { buildPortDrawerInfo } from '../../src/application/portDrawerInfo';
import type { PortCollection } from '../../src/domain/seaRoute';

const EMPTY = { routes: [], destinations: [], portPagePath: null, placeName: undefined, guide: undefined };

function portData(): PortCollection {
    return {
        type: 'FeatureCollection',
        places: {
            a: { name: 'A', hasPage: true },
            b: { name: 'B' },
            c: { name: 'C', hasPage: true },
        },
        features: [
            {
                type: 'Feature',
                properties: {
                    portId: 'JP01',
                    portName: 'A港',
                    placeId: 'a',
                    guide: '待合所の横',
                    routes: [
                        { routeId: '1', layer: 'seaRoute', routeName: 'A～B', dests: ['b'] },
                        { routeId: '2', layer: 'seaRoute_limited', dests: ['b', 'c', 'a'] },
                        { routeId: '3', layer: 'unknownLayer', routeName: '不明', dests: ['c'] },
                        { routeId: '4', layer: 'seaRoute', routeName: '周遊', dests: ['zz'] },
                    ],
                },
                geometry: null,
            },
            { type: 'Feature', properties: { portId: 'JP09', portName: '旧データ' }, geometry: null },
        ],
    };
}

describe('buildPortDrawerInfo', () => {
    it('旧レイヤー名の航路も、海外の国内航路として出す', () => {
        const data = portData();
        data.features[0].properties.routes = [
            { routeId: 'KR010101', layer: 'seaRoute_KR', dests: [] },
            { routeId: 'TW010101', layer: 'seaRoute_overseas', dests: [] },
        ];
        expect(buildPortDrawerInfo('JP01', data).routes.map(({ sourceId }) => sourceId))
            .toEqual(['geojson_overseas_sea_route', 'geojson_overseas_sea_route']);
    });

    it('発着航路・行き先・港ページ・案内を組み立てる', () => {
        expect(buildPortDrawerInfo('JP01', portData())).toEqual({
            routes: [
                { routeId: '1', sourceId: 'geojson_sea_route', routeName: 'A～B' },
                { routeId: '2', sourceId: 'geojson_limited_sea_route', routeName: '2' },
                { routeId: '4', sourceId: 'geojson_sea_route', routeName: '周遊' },
            ],
            destinations: [
                { placeId: 'b', name: 'B', href: null },
                { placeId: 'c', name: 'C', href: '/port/c/' },
            ],
            portPagePath: '/port/a/',
            placeName: 'A',
            guide: '待合所の横',
        });
    });

    it('未知のレイヤーの航路とその行き先は出さない', () => {
        const info = buildPortDrawerInfo('JP01', {
            ...portData(),
            features: [{ type: 'Feature', properties: { portId: 'JP01', routes: [{ routeId: '3', layer: 'unknownLayer', dests: ['c'] }] }, geometry: null }],
        });
        expect(info.routes).toEqual([]);
        expect(info.destinations).toEqual([]);
    });

    it('新しい項目のない旧データ・不明な portId・データなしは空にする', () => {
        expect(buildPortDrawerInfo('JP09', portData())).toEqual(EMPTY);
        expect(buildPortDrawerInfo('JP99', portData())).toEqual(EMPTY);
        expect(buildPortDrawerInfo(undefined, portData())).toEqual(EMPTY);
        expect(buildPortDrawerInfo('JP01', null)).toEqual(EMPTY);
    });

    it('港ページのない地名には港ページのリンクを出さない', () => {
        const data = portData();
        data.features[0].properties.placeId = 'b';
        expect(buildPortDrawerInfo('JP01', data).portPagePath).toBeNull();
    });
});
