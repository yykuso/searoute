import { describe, expect, it } from 'vitest';
import {
    buildPortPagePath,
    buildPortPageView,
    groupFeaturedPlaces,
    normalizePortPages,
    placeHref,
    regionLabel,
} from '../../src/domain/portPage';
import type { RoutePageRecord } from '../../src/domain/routePage';

const raw = {
    places: [
        { placeId: 'himakajima-aichi', name: '日間賀島', kind: 'island', region: '23', featured: true, hasPage: true, routeIds: ['1', '2'] },
        { placeId: 'minamichita-aichi', name: '南知多', kind: 'town', region: '23', hasPage: true, routeIds: ['1', '3'] },
        { placeId: 'mihama-aichi', name: '美浜', kind: 'town', region: '23', hasPage: false, routeIds: ['2'] },
        { placeId: 'busan-kr', name: '釜山', kind: 'town', region: 'KR', featured: true, hasPage: true, routeIds: ['9', '10'] },
        { placeId: 'TODO-KR00081-kr', name: '仮', kind: 'island', region: 'KR', hasPage: true, routeIds: ['9', '10'] },
        { placeId: 'nopage-aichi', name: 'データなし', kind: 'town', region: '23', featured: true, hasPage: true, routeIds: ['1', '2'] },
    ],
    pages: [
        {
            placeId: 'himakajima-aichi',
            ports: [{ portId: 'JP1', name: '日間賀島西', lon: 137, lat: 34.7, guide: '待合所の前' }, { portId: 'JP2', name: '日間賀島東', lon: 137.01, lat: 34.7 }],
            routes: [
                { routeId: '1', layer: 'seaRoute', portIds: ['JP1', 'JP2'], dests: ['minamichita-aichi'] },
                { routeId: '2', layer: 'seaRoute', portIds: ['JP1'], dests: ['mihama-aichi', 'minamichita-aichi'] },
                { routeId: '4', layer: 'seaRoute', portIds: ['JP2'], dests: [] },
                { routeId: '404', layer: 'seaRoute', portIds: ['JP2'], dests: ['mihama-aichi'] },
            ],
            destPorts: [{ portId: 'JP3', name: '師崎', lon: 136.97, lat: 34.69 }],
        },
        { placeId: 'busan-kr', ports: [], routes: [], destPorts: [] },
        { placeId: 'minamichita-aichi', ports: [], routes: [], destPorts: [] },
    ],
};

const route = (routeId: string, extra: Partial<RoutePageRecord> = {}): RoutePageRecord => ({ routeId, layer: 'seaRoute', routeName: `航路${routeId}`, ports: [], ...extra });

describe('normalizePortPages', () => {
    it('港ページは日本の地名で正式な ID のものだけ。ページのデータがない地名はページなし・港一覧なしにする', () => {
        const data = normalizePortPages(raw);
        const byId = Object.fromEntries(data.places.map((place) => [place.placeId, place]));
        expect(byId['himakajima-aichi']).toMatchObject({ hasPage: true, featured: true, kind: 'island' });
        expect(byId['busan-kr']).toMatchObject({ hasPage: false, featured: false });
        expect(byId['TODO-KR00081-kr'].hasPage).toBe(false);
        expect(byId['nopage-aichi']).toMatchObject({ hasPage: false, featured: false });
        expect(data.pages.map((page) => page.placeId)).toEqual(['himakajima-aichi', 'minamichita-aichi']);
        expect(data.pages[0].ports[0].guide).toBe('待合所の前');
    });

    it('placeId の重複は throw、壊れたデータは空', () => {
        expect(() => normalizePortPages({ places: [raw.places[0], raw.places[0]], pages: [] })).toThrow('重複');
        expect(normalizePortPages(null)).toEqual({ places: [], pages: [] });
    });
});

describe('regionLabel・buildPortPagePath・placeHref', () => {
    it('都道府県名・国名に直し、地名のリンク先を決める', () => {
        expect(regionLabel('01')).toBe('北海道');
        expect(regionLabel('47')).toBe('沖縄県');
        expect(regionLabel('KR')).toBe('韓国');
        expect(buildPortPagePath('himakajima-aichi')).toBe('/port/himakajima-aichi/');
        const data = normalizePortPages(raw);
        const byId = Object.fromEntries(data.places.map((place) => [place.placeId, place]));
        const routeIds = new Set(['1', '2', '3']);
        expect(placeHref(byId['himakajima-aichi'], routeIds)).toBe('/port/himakajima-aichi/');
        expect(placeHref(byId['mihama-aichi'], routeIds)).toBe('/route/2/');
        expect(placeHref(byId['busan-kr'], routeIds)).toBeNull();
    });
});

describe('groupFeaturedPlaces', () => {
    it('港一覧に載せる地名を都道府県ごとに、航路の多い順で並べる', () => {
        const groups = groupFeaturedPlaces(normalizePortPages(raw).places);
        expect(groups).toHaveLength(1);
        expect(groups[0]).toMatchObject({ region: '23', label: '愛知県' });
        expect(groups[0].places.map((place) => place.placeId)).toEqual(['himakajima-aichi']);
    });
});

describe('buildPortPageView', () => {
    it('航路詳細ページのある航路だけを、通常運航→季節運航の順に並べ、行き先を航路の数の多い順にまとめる', () => {
        const data = normalizePortPages(raw);
        const view = buildPortPageView(data.pages[0], data, [route('1', { freq: 3 }), route('2', { note: 'season', freq: 3 }), route('4', { freq: 1 })]);
        expect(view?.routes.map(({ route: item }) => item.routeId)).toEqual(['1', '4', '2']);
        expect(view?.routes[0].pierNames).toEqual(['日間賀島西', '日間賀島東']);
        expect(view?.destinations.map(({ place, count, href }) => [place.name, count, href])).toEqual([
            ['南知多', 2, '/port/minamichita-aichi/'],
            ['美浜', 1, '/route/2/'],
        ]);
        expect(view?.loopCount).toBe(1);
    });
});
