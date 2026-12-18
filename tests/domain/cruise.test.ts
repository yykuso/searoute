import { describe, expect, it } from 'vitest';
import { cruiseDetailsFromProperties, groupCruisesByPort } from '../../src/domain/seaRoute';

describe('cruiseDetailsFromProperties', () => {
    it('点のプロパティからドロワー用の詳細を作る（courses・wikipedia は JSON 文字列）', () => {
        const details = cruiseDetailsFromProperties({
            cruiseId: 'CRJP04001',
            businessName: '丸文松島汽船',
            cruiseName: '松島湾周遊',
            portId: 'JP04022',
            water: 'sea',
            url: 'https://example.jp/',
            season: '通年',
            shipName: '仁王丸',
            info: '予約不要',
            courses: JSON.stringify([{ name: '政宗コース', durationInfo: '約50分', fare: '大人 1,500円', spots: ['仁王島'] }]),
            wikipedia: JSON.stringify([{ title: '松島', url: 'https://ja.wikipedia.org/wiki/松島' }]),
        });
        expect(details).toEqual({
            water: 'sea',
            url: 'https://example.jp/',
            season: '通年',
            shipName: '仁王丸',
            info: '予約不要',
            courses: [{ name: '政宗コース', durationInfo: '約50分', fare: '大人 1,500円', spots: ['仁王島'] }],
            wikipedia: [{ title: '松島', url: 'https://ja.wikipedia.org/wiki/松島' }],
        });
    });

    it('壊れた JSON・無い項目は空にする', () => {
        const details = cruiseDetailsFromProperties({
            cruiseId: 'CRJP04001', businessName: 'a', cruiseName: 'b', portId: 'JP04022', courses: '{壊れた',
        });
        expect(details).toEqual({ courses: [], wikipedia: [] });
    });
});

describe('groupCruisesByPort', () => {
    const feature = (cruiseId: string, portId: string, coordinates: number[]) => ({
        properties: { cruiseId, businessName: 'a', cruiseName: `船${cruiseId}`, portId },
        geometry: { coordinates },
    });

    it('同じ乗り場の周遊船を 1 つのピンにまとめて港の名前を付け、全件を引けるようにする', () => {
        const { pins, cruisesByPort } = groupCruisesByPort([feature('1', 'P1', [130, 33]), feature('2', 'P2', [131, 34]), feature('3', 'P1', [130, 33])], new Map([['P1', '日本橋']]));
        expect(pins).toEqual([
            { properties: { portId: 'P1', portName: '日本橋' }, coordinates: [130, 33] },
            { properties: { portId: 'P2', portName: '' }, coordinates: [131, 34] },
        ]);
        expect(cruisesByPort.get('P1')?.map((cruise) => cruise.cruiseId)).toEqual(['1', '3']);
    });
});
