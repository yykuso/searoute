import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LISTED_REGIONS, overseasRegionPath } from '../../src/domain/routeListPath';

/** ひな形（ビルドで port/・route/・overseasRouteList/ に展開して消す） */
const NOT_SERVED_AS_PAGE = ['port', 'routeDetail', 'overseasRegion'];

describe('Workers の転送の設定', () => {
    const rules = readFileSync('workers/site/_redirects', 'utf8').split(/\r?\n/).filter(Boolean).map((line) => line.split(' '));

    it('すべてのページで、.html 付きの URL を 308 で転送する', () => {
        const pages = readdirSync('pages')
            .filter((name) => name.endsWith('.html'))
            .map((name) => name.replace(/\.html$/, ''))
            .filter((name) => !NOT_SERVED_AS_PAGE.includes(name));

        expect(pages).toContain('index');
        for (const page of pages) {
            expect(rules).toContainEqual([`/${page}.html`, page === 'index' ? '/' : `/${page}`, '308']);
        }
        for (const path of LISTED_REGIONS.map(overseasRegionPath)) {
            expect(rules).toContainEqual([`${path}.html`, path, '308']);
        }
    });

    it('航路・港の詳細ページは、末尾にスラッシュを付けた URL へ 308 で転送する', () => {
        expect(rules).toContainEqual(['/route/:id', '/route/:id/', '308']);
        expect(rules).toContainEqual(['/port/:id', '/port/:id/', '308']);
        expect(rules.every(([, , status]) => status === '308')).toBe(true);
    });
});
