// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { readRouteDetailMap } from '../../../src/presentation/routeDetail/routeDetailMap';

const ports = [
    { name: '稚内', lon: 141.68254, lat: 45.41617 },
    { name: '鴛泊', lon: 141.22879, lat: 45.24182 },
];
const PORT_BOUNDS = [141.22879, 45.24182, 141.68254, 45.41617];

function read(attributes: Record<string, string>) {
    const element = document.createElement('div');
    const base = { 'data-route-id': '10101', 'data-source-layer': 'seaRoute', 'data-ports': JSON.stringify(ports) };
    for (const [name, value] of Object.entries({ ...base, ...attributes })) element.setAttribute(name, value);
    return readRouteDetailMap(element);
}

describe('readRouteDetailMap', () => {
    it('data 属性から航路・港・表示範囲を読む', () => {
        expect(read({ 'data-bbox': '[141.04616,45.24146,141.71621,45.47422]' })).toMatchObject({
            routes: [{ routeId: '10101', layer: 'seaRoute' }],
            bounds: [141.04616, 45.24146, 141.71621, 45.47422],
            ports,
        });
    });

    it('bbox がない・不正なら港から範囲を作る', () => {
        expect(read({})?.bounds).toEqual(PORT_BOUNDS);
        for (const bbox of ['oops', '[1,2,3]']) expect(read({ 'data-bbox': bbox })?.bounds).toEqual(PORT_BOUNDS);
    });

    it('港が不正な JSON・routeId がない・範囲が決まらないときは null（地図を出さない）', () => {
        expect(read({ 'data-ports': '[{"name":' })).toBeNull();
        expect(read({ 'data-route-id': '' })).toBeNull();
        expect(read({ 'data-ports': '[]' })).toBeNull();
    });
});
