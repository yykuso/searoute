import { describe, expect, it } from 'vitest';
import { buildRouteLineLayers, ROUTE_NOTE_DASH, routeBarStyle } from '../../../src/presentation/common/routeLineLayers';

describe('buildRouteLineLayers', () => {
    const layers = buildRouteLineLayers({
        id: 'route-line',
        source: 'route',
        sourceLayer: 'seaRoute',
        filter: ['==', ['to-string', ['get', 'routeId']], '10101'],
        width: 4,
    });

    it('通常・季節運航・運休中の 3 枚に分け、note で振り分ける', () => {
        expect(layers.map((layer) => layer.id)).toEqual(['route-line', 'route-line-season', 'route-line-suspend']);
        expect(layers.every((layer) => layer.type === 'line' && layer.source === 'route' && layer['source-layer'] === 'seaRoute')).toBe(true);
        expect(layers[0].filter).toEqual(['all',
            ['==', ['to-string', ['get', 'routeId']], '10101'],
            ['!', ['in', ['coalesce', ['get', 'note'], ''], ['literal', ['season', 'suspend']]]]]);
        expect(layers[1].filter).toEqual(['all', ['==', ['to-string', ['get', 'routeId']], '10101'], ['==', ['get', 'note'], 'season']]);
        expect(layers[2].filter).toEqual(['all', ['==', ['to-string', ['get', 'routeId']], '10101'], ['==', ['get', 'note'], 'suspend']]);
    });

    it('季節運航・運休中は破線（大きな地図と同じ間隔）、通常は実線', () => {
        expect(layers[0].paint).not.toHaveProperty('line-dasharray');
        expect(layers[1].paint?.['line-dasharray']).toEqual(ROUTE_NOTE_DASH.season);
        expect(layers[2].paint?.['line-dasharray']).toEqual(ROUTE_NOTE_DASH.suspend);
        for (const layer of layers) {
            expect(layer.paint?.['line-width']).toBe(4);
            expect(layer.paint?.['line-color']).toEqual(['coalesce', ['get', 'color'], '#1f4e79']);
        }
    });
});

describe('routeBarStyle', () => {
    it('色は 16 進のときだけ使い、note で線種を変える', () => {
        expect(routeBarStyle({ color: '#ff0000' })).toEqual({ borderLeftColor: '#ff0000', borderLeftStyle: 'solid' });
        expect(routeBarStyle({ color: 'red;background:url(x)', note: 'season' })).toEqual({ borderLeftColor: '#1f4e79', borderLeftStyle: 'dashed' });
        expect(routeBarStyle({ note: 'suspend' })).toEqual({ borderLeftColor: '#1f4e79', borderLeftStyle: 'dotted' });
    });
});
