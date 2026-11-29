import { describe, expect, it } from 'vitest';
import { buildSitemapXml, toCanonicalPath } from '../../src/application/sitemap';
import type { RoutePageRecord } from '../../src/domain/routePage';

const SITE = 'https://searoute.info';
const PAGES = ['index.html', 'routeList.html'];

function record(routeId: string, lastChecked?: string): RoutePageRecord {
    return { routeId, layer: 'seaRoute', routeName: 'A', ports: [], ...(lastChecked ? { lastChecked } : {}) };
}

function urls(xml: string): Array<{ loc: string; lastmod?: string }> {
    return [...xml.matchAll(/<url><loc>(.*?)<\/loc>(?:<lastmod>(.*?)<\/lastmod>)?<\/url>/g)]
        .map(([, loc, lastmod]) => (lastmod ? { loc, lastmod } : { loc }));
}

describe('toCanonicalPath', () => {
    it('index.html はディレクトリ、foo.html は拡張子なし', () => {
        expect(toCanonicalPath('index.html')).toBe('');
        expect(toCanonicalPath('routeList.html')).toBe('routeList');
        expect(toCanonicalPath('route/1/index.html')).toBe('route/1/');
    });
});

describe('buildSitemapXml', () => {
    it('トップ・航路一覧・航路詳細の正規 URL を並べる', () => {
        const xml = buildSitemapXml(PAGES, [record('10101'), record('220402')], SITE);
        expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
        expect(urls(xml).map((u) => u.loc)).toEqual([
            'https://searoute.info/',
            'https://searoute.info/routeList',
            'https://searoute.info/route/10101/',
            'https://searoute.info/route/220402/',
        ]);
    });

    it('航路詳細の lastmod は情報確認日（lastChecked）。トップ・一覧には付けない', () => {
        const xml = buildSitemapXml(PAGES, [record('10101', '2026-11-25')], SITE);
        expect(urls(xml)).toEqual([
            { loc: 'https://searoute.info/' },
            { loc: 'https://searoute.info/routeList' },
            { loc: 'https://searoute.info/route/10101/', lastmod: '2026-11-25' },
        ]);
    });

    it('lastChecked が無い・日付形式でないときは lastmod を付けない', () => {
        const xml = buildSitemapXml(PAGES, [record('1'), record('2', '不明'), record('3', '2026/11/25')], SITE);
        expect(urls(xml).slice(2)).toEqual([
            { loc: 'https://searoute.info/route/1/' },
            { loc: 'https://searoute.info/route/2/' },
            { loc: 'https://searoute.info/route/3/' },
        ]);
    });

    it('routeId は詳細ページのファイル名と同じく URL エンコードし、XML としてエスケープする', () => {
        const xml = buildSitemapXml(PAGES, [record('a&b')], SITE);
        expect(xml).toContain('<loc>https://searoute.info/route/a%26b/</loc>');
        expect(xml).not.toMatch(/&(?!amp;|lt;|gt;|quot;|apos;)/);
    });
});
