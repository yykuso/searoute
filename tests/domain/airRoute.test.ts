import { describe, expect, it } from 'vitest';
import { buildDestinations, getAirportName, greatCircle } from '../../src/domain/airRoute';
import type { Airport, AirRoute } from '../../src/domain/airRoute';

const airport = (id: string, country: string, nameJa: string | null = null): Airport => ({
    id, iata: id.slice(-3), icao: id, name: `${id} Airport`, nameJa, country, routeCount: 1, coordinates: [0, 0],
});
const airports = new Map([
    airport('CTS', 'JP', '新千歳空港'), airport('HND', 'JP', '東京国際空港'), airport('AKJ', 'JP', '旭川空港'), airport('ICN', 'KR', '仁川国際空港'), airport('XXX', 'KR'),
].map((a) => [a.id, a]));
const route = (from: string, to: string, over: Partial<AirRoute> = {}): AirRoute => ({ from, to, airlines: [{ name: 'All Nippon Airways', nameJa: '全日本空輸', seasonal: false }], source: 'wikipedia', ...over });

describe('buildDestinations', () => {
    it('どちら向きの路線からも行き先を集め、同じ国とそれ以外に分ける', () => {
        const { domestic, international } = buildDestinations('CTS', [route('CTS', 'HND'), route('ICN', 'CTS'), route('HND', 'ICN')], airports);
        expect(domestic.map((d) => d.airport.id)).toEqual(['HND']);
        expect(international.map((d) => d.airport.id)).toEqual(['ICN']);
    });

    it('路線の多い空港から並べ、航空会社は日本語名、季節運航と未確認の印を付ける', () => {
        const big = new Map(airports);
        big.set('HND', { ...airports.get('HND')!, routeCount: 100 });
        const { domestic, international } = buildDestinations('CTS', [
            route('AKJ', 'CTS', { airlines: [{ name: 'X Air', nameJa: null, seasonal: true }] }),
            route('CTS', 'HND'),
            route('CTS', 'XXX', { source: 'vrs', airlines: [] }),
        ], big);
        expect(domestic.map((d) => d.airport.id)).toEqual(['HND', 'AKJ']);
        expect(domestic[0]).toMatchObject({ airlines: [{ name: '全日本空輸', seasonal: false }], unverified: false });
        expect(domestic[1].airlines).toEqual([{ name: 'X Air', seasonal: true }]);
        expect(international[0].unverified).toBe(true);
    });

    it('空港データにない行き先は飛ばす', () => {
        expect(buildDestinations('CTS', [route('CTS', 'ZZZ')], airports)).toEqual({ domestic: [], international: [] });
    });
});

it('日本語名がなければ英語名を出す', () => {
    expect(getAirportName(airports.get('HND')!)).toBe('東京国際空港');
    expect(getAirportName(airports.get('XXX')!)).toBe('XXX Airport');
});

describe('greatCircle', () => {
    const maxStep = (line: [number, number][]) => Math.max(...line.slice(1).map(([x], i) => Math.abs(x - line[i][0])));

    it('両端が一致し、北半球の東西の路線は北へふくらむ', () => {
        const line = greatCircle([140, 35], [0, 51]);
        expect(line[0]).toEqual([140, 35]);
        expect(line.at(-1)![0]).toBeCloseTo(0);
        expect(line.at(-1)![1]).toBeCloseTo(51);
        expect(Math.max(...line.map(([, y]) => y))).toBeGreaterThan(60);
    });

    it('日付変更線をまたいでも経度が続く', () => {
        const line = greatCircle([140.4, 35.8], [-157.9, 21.3]);
        expect(maxStep(line)).toBeLessThan(20);
        expect(line.at(-1)![0]).toBeCloseTo(202.1);
    });

    it('ごく近い・同じ・正反対の 2 点でも数値になる', () => {
        for (const to of [[140.001, 35], [140, 35], [-40, -35]] as [number, number][]) {
            expect(greatCircle([140, 35], to).flat().every(Number.isFinite)).toBe(true);
        }
    });
});
