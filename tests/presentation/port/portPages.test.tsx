// @vitest-environment jsdom
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { buildPortListHead, buildPortPageDescription, buildPortPageHead, buildPortPageTitle } from '../../../src/application/portPagePublication';
import { buildSitemapXml } from '../../../src/application/sitemap';
import { buildPortPageView, groupFeaturedPlaces, normalizePortPages } from '../../../src/domain/portPage';
import type { RoutePageRecord } from '../../../src/domain/routePage';
import { renderPortPages } from '../../../src/entrypoints/prerender';
import { PortListPage, PortPage } from '../../../src/presentation/port/PortPages';
import { portMapBounds, readPortMapOptions } from '../../../src/presentation/port/portMap';

const data = normalizePortPages({
    places: [
        { placeId: 'himakajima-aichi', name: '日間賀島', kind: 'island', region: '23', featured: true, hasPage: true, routeIds: ['1', '2'] },
        { placeId: 'mihama-aichi', name: '美浜', kind: 'town', region: '23', hasPage: false, routeIds: ['2'] },
        { placeId: 'busan-kr', name: '釜山', kind: 'town', region: 'KR', hasPage: false, routeIds: ['2', '9'] },
    ],
    pages: [{
        placeId: 'himakajima-aichi',
        ports: [{ portId: 'JP1', name: '日間賀島西', lon: 137, lat: 34.7, guide: '待合所の前' }],
        routes: [
            { routeId: '1', layer: 'seaRoute', portIds: ['JP1'], dests: ['busan-kr'] },
            { routeId: '2', layer: 'seaRoute', portIds: ['JP1'], dests: ['mihama-aichi'] },
        ],
        destPorts: [{ portId: 'JP3', name: '河和', lon: 136.9, lat: 34.75 }],
    }],
});
const routePages: RoutePageRecord[] = [
    { routeId: '1', layer: 'seaRoute', businessName: '名鉄海上観光船', routeName: '師崎～日間賀島', freqInfo: '1日10往復', color: '#ff0000', ports: [] },
    { routeId: '2', layer: 'seaRoute', routeName: '河和～日間賀島', note: 'season', info: '夏季のみ', ports: [] },
];

describe('港一覧ページ', () => {
    it('港一覧に載せる地名を地方・都道府県ごとに港ページへのリンクで並べ、地方へ飛ぶリンクを置き、ヘッダーの「港」を現在地にする', () => {
        const document = new DOMParser().parseFromString(renderToString(<PortListPage groups={groupFeaturedPlaces(data.places)} />), 'text/html');
        expect(document.querySelector('h1')?.textContent).toBe('港一覧');
        expect(document.querySelector('header nav[aria-label="メイン"] a[aria-current="page"]')?.getAttribute('href')).toBe('/port/');
        expect([...document.querySelectorAll('nav[aria-label="地方"] a')].map((a) => [a.textContent, a.getAttribute('href')])).toEqual([['中部', '#area-chubu']]);
        const section = document.querySelector('section#area-chubu');
        expect(section?.querySelector('h2')?.textContent).toBe('中部');
        expect(section?.querySelector('h3')?.textContent).toBe('愛知県');
        expect([...document.querySelectorAll('main section ul a')].map((a) => a.getAttribute('href'))).toEqual(['/port/himakajima-aichi/']);
        expect(buildPortListHead('https://searoute.info')).toContain('<link rel="canonical" href="https://searoute.info/port/">');
    });
});

describe('港ページ', () => {
    const view = buildPortPageView(data.pages[0], data, routePages);
    if (!view) throw new Error('view がない');
    const document = new DOMParser().parseFromString(renderToString(<PortPage view={view} />), 'text/html');

    it('見出し・行き先・発着する航路・乗り場を描画する', () => {
        expect(document.querySelector('h1')?.textContent).toBe('日間賀島の航路・乗り場');
        expect([...document.querySelectorAll('nav[aria-label="パンくずリスト"] a')].map((a) => a.getAttribute('href'))).toEqual(['/', '/port/']);
        // 港ページのない美浜は航路が 1 本なので航路詳細へ、釜山はリンクなし（国名を添える）
        const dests = [...document.querySelectorAll('main ul')[0].querySelectorAll('li')];
        expect(dests.map((li) => [li.textContent, li.querySelector('a')?.getAttribute('href') ?? null])).toEqual([
            ['釜山（韓国）1', null],
            ['美浜1', '/route/2/'],
        ]);
        const routes = [...document.querySelectorAll('main ul')[1].querySelectorAll('li')];
        expect(routes[0].querySelector('a')?.getAttribute('href')).toBe('/route/1/');
        expect(routes[0].textContent).toContain('1日10往復');
        expect(routes[1].textContent).toContain('季節運航');
        expect(routes[1].textContent).toContain('夏季のみ');
        // 地図の線と同じ色で左に帯を付ける（季節運航は破線。色が無ければ既定の色）
        expect((routes[0] as HTMLElement).style.borderLeftColor).toBe('rgb(255, 0, 0)');
        expect((routes[0] as HTMLElement).style.borderLeftStyle).toBe('solid');
        expect((routes[1] as HTMLElement).style.borderLeftColor).toBe('rgb(31, 78, 121)');
        expect((routes[1] as HTMLElement).style.borderLeftStyle).toBe('dashed');
        expect(document.querySelector('dl dd')?.textContent).toContain('待合所の前');
    });

    it('地図の差し込み口に航路・乗り場・行き先の乗り場を渡す', () => {
        const element = document.getElementById('port-map') as HTMLElement;
        const options = readPortMapOptions(element);
        expect(options?.routes).toEqual([{ routeId: '1', layer: 'seaRoute' }, { routeId: '2', layer: 'seaRoute' }]);
        expect(options && portMapBounds(options)).toEqual([136.9, 34.7, 137, 34.75]);
    });

    it('head と説明文・サイトマップ', () => {
        expect(buildPortPageTitle(view)).toBe('日間賀島の航路・船の乗り場 | おでかけ航路マップ');
        expect(buildPortPageDescription(view)).toBe('日間賀島（愛知県）を発着する航路 2 本と行ける場所の一覧。行き先：釜山・美浜。乗り場：日間賀島西。');
        expect(buildPortPageHead(view, 'https://searoute.info')).toContain('"name":"港一覧","item":"https://searoute.info/port/"');
        const pages = renderPortPages(data, routePages);
        expect(pages.map(({ fileName, path }) => [fileName, path])).toEqual([
            ['port/index.html', '/port/'],
            ['port/himakajima-aichi/index.html', '/port/himakajima-aichi/'],
        ]);
        expect(buildSitemapXml([], [], 'https://searoute.info', pages.map(({ path }) => path))).toContain('<loc>https://searoute.info/port/himakajima-aichi/</loc>');
    });

    it('壊れた data-map は読まない', () => {
        const element = document.createElement('div');
        element.dataset.map = '{';
        expect(readPortMapOptions(element)).toBeNull();
    });
});
