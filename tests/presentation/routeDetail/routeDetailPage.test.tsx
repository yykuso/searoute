// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { RoutePageRecord } from '../../../src/domain/routePage';
import { RouteDetailPage } from '../../../src/presentation/routeDetail/RouteDetailPage';

afterEach(cleanup);

const compact = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, '');

function fullRecord(): RoutePageRecord {
    return {
        routeId: '10101',
        layer: 'seaRoute',
        businessName: 'ハートランドフェリー',
        routeName: '稚内～利礼島（鴛泊）～礼文（香深）',
        url: 'https://heartlandferry.jp/timetable/',
        freq: 3,
        freqInfo: '1日2～3往復',
        car: 1,
        bike: 1,
        bicycle: 1,
        shipName: 'アマポーラ宗谷, サイプリア宗谷, ボレアース宗谷',
        durationInfo: '稚内～香深 約1時間55分、稚内～鴛泊 約1時間40分',
        wikipedia: [
            { title: 'ハートランドフェリー', url: 'https://ja.wikipedia.org/wiki/%E3%83%8F%E3%83%BC%E3%83%88%E3%83%A9%E3%83%B3%E3%83%89%E3%83%95%E3%82%A7%E3%83%AA%E3%83%BC' },
            { title: '利尻島', url: 'https://ja.wikipedia.org/wiki/%E5%88%A9%E5%B0%BB%E5%B3%B6' },
        ],
        bbox: [141.04616, 45.24146, 141.71621, 45.47422],
        lastChecked: '2026-11-25',
        ports: [
            { name: '稚内', lon: 141.68254, lat: 45.41617 },
            { name: '鴛泊', lon: 141.22879, lat: 45.24182 },
            { name: '香深', lon: 141.04616, lat: 45.29791 },
        ],
    };
}

const relatedRecord: RoutePageRecord = {
    routeId: '10102',
    layer: 'seaRoute',
    businessName: 'ハートランドフェリー',
    routeName: '利礼島（沓形）～礼文（香深）',
    ports: [],
};

const dtTexts = () => [...document.querySelectorAll('dl dt')].map((element) => compact(element.textContent));
const ddFor = (label: string) => {
    const dt = [...document.querySelectorAll('dl dt')].find((element) => compact(element.textContent) === label);
    return dt?.nextElementSibling ?? null;
};

describe('RouteDetailPage', () => {
    it('値がそろった航路：見出し・情報・ボタン・関連航路・地図の差し込み口を描画する', () => {
        render(<RouteDetailPage record={fullRecord()} related={[relatedRecord]} />);

        expect(compact(screen.getByRole('heading', { level: 1 }).textContent)).toBe('稚内～利礼島（鴛泊）～礼文（香深）');
        expect(compact(document.querySelector('.route-detail-operator')?.textContent)).toBe('ハートランドフェリー');

        expect(dtTexts()).toEqual(['事業者', '発着港', '運航頻度', '乗船時間', '船名', '車両航送', '情報確認日']);
        expect([...(ddFor('乗船時間')?.querySelectorAll('span') ?? [])].map((element) => element.textContent))
            .toEqual(['稚内～香深 約1時間55分', '稚内～鴛泊 約1時間40分']);
        expect(compact(ddFor('発着港')?.textContent)).toBe('稚内⇄鴛泊⇄香深');
        expect(compact(ddFor('船名')?.textContent)).toBe('アマポーラ宗谷、サイプリア宗谷、ボレアース宗谷');
        expect(compact(ddFor('車両航送')?.textContent)).toBe('自動車・バイク・自転車可');

        const mapLink = screen.getByRole('link', { name: /大きな地図で見る/ });
        expect(mapLink.getAttribute('href')).toBe('/?share=route&routeId=10101&sourceId=geojson_sea_route');
        const officialLink = screen.getByRole('link', { name: /時刻表（公式サイト）/ });
        expect(officialLink.getAttribute('href')).toBe('https://heartlandferry.jp/timetable/');
        expect(officialLink.getAttribute('target')).toBe('_blank');
        expect(officialLink.getAttribute('rel')).toBe('noopener noreferrer');

        expect(screen.getByRole('heading', { level: 2, name: 'Wikipedia の関連記事' })).toBeTruthy();
        const wikiLinks = [...document.querySelectorAll('.route-detail-wikipedia a')];
        expect(wikiLinks.map((element) => compact(element.textContent))).toEqual(['ハートランドフェリー', '利尻島']);
        expect(wikiLinks[1].getAttribute('href')).toBe('https://ja.wikipedia.org/wiki/%E5%88%A9%E5%B0%BB%E5%B3%B6');
        expect(wikiLinks[1].getAttribute('target')).toBe('_blank');
        expect(wikiLinks[1].getAttribute('rel')).toBe('noopener noreferrer');

        expect(screen.getByRole('heading', { level: 2, name: '同じ事業者の航路' })).toBeTruthy();
        expect(screen.getByRole('link', { name: /利礼島（沓形）～礼文（香深）/ }).getAttribute('href')).toBe('/route/10102/');

        const crumbs = [...document.querySelectorAll('nav[aria-label="パンくずリスト"] a')].map((element) => element.getAttribute('href'));
        expect(crumbs).toEqual(['/', '/routeList', '/routeList#domestic']);

        const map = document.getElementById('route-detail-map') as HTMLElement;
        expect(map.getAttribute('aria-label')).toBe('航路の地図');
        expect(map.dataset.routeId).toBe('10101');
        expect(map.dataset.sourceLayer).toBe('seaRoute');
        expect(JSON.parse(map.dataset.bbox as string)).toEqual(fullRecord().bbox);
        expect(JSON.parse(map.dataset.ports as string)).toEqual(fullRecord().ports);

        // ヘッダーはマップ・航路一覧への絶対リンク（現在ページの強調なし）
        const headerLinks = [...document.querySelectorAll('header nav[aria-label="メイン"] a')];
        expect(headerLinks.map((element) => element.getAttribute('href'))).toEqual(['/', '/routeList', '/port/', '/about']);
        expect(headerLinks.some((element) => element.hasAttribute('aria-current'))).toBe(false);
        expect(document.querySelector('header p a')?.getAttribute('href')).toBe('/');
        expect(document.querySelector('header p a img')?.getAttribute('src')).toBe('/img/icon-mark.svg');
    });

    it('値が欠けた航路：該当行・公式ボタン・関連セクションを出さない', () => {
        const record: RoutePageRecord = {
            routeId: '99999',
            layer: 'seaRoute_international',
            routeName: '欠損航路',
            ports: [{ name: '博多', lon: 130.4, lat: 33.6 }],
        };
        render(<RouteDetailPage record={record} related={[]} />);

        expect(dtTexts()).toEqual(['発着港']);
        expect(compact(ddFor('発着港')?.textContent)).toBe('博多');
        expect(screen.queryByRole('link', { name: /時刻表（公式サイト）/ })).toBeNull();
        expect(screen.queryByRole('heading', { name: '同じ事業者の航路' })).toBeNull();
        expect(screen.queryByRole('heading', { name: 'Wikipedia の関連記事' })).toBeNull();
        expect(screen.getByRole('link', { name: /大きな地図で見る/ }).getAttribute('href'))
            .toBe('/?share=route&routeId=99999&sourceId=geojson_international_sea_route');
        expect(document.querySelector('nav[aria-label="パンくずリスト"] a[href="/routeList#international"]')).toBeTruthy();
    });

    it('Wikipedia 以外・http の URL は出さず、残りが無ければ見出しも出さない', () => {
        const record: RoutePageRecord = {
            ...fullRecord(),
            wikipedia: [
                { title: '偽', url: 'https://example.com/wiki/x' },
                { title: '平文', url: 'http://ja.wikipedia.org/wiki/x' },
                { title: 'JS', url: 'javascript:alert(1)' },
            ],
        };
        render(<RouteDetailPage record={record} related={[]} />);
        expect(screen.queryByRole('heading', { name: 'Wikipedia の関連記事' })).toBeNull();
        expect(document.querySelector('.route-detail-wikipedia')).toBeNull();
    });

    it('紹介文：空行で段落に分け、見出しと一緒に出す', () => {
        render(<RouteDetailPage record={{ ...fullRecord(), description: '1段落目。\n\n2段落目。\n同じ段落の次の行。\n\n' }} related={[]} />);
        expect(screen.getByRole('heading', { level: 2, name: '航路の紹介' })).toBeTruthy();
        expect([...document.querySelectorAll('.route-detail-description p')].map((element) => element.textContent))
            .toEqual(['1段落目。', '2段落目。\n同じ段落の次の行。']);
    });

    it('紹介文が無い・空白だけなら見出しも出さない', () => {
        const { rerender } = render(<RouteDetailPage record={fullRecord()} related={[]} />);
        expect(screen.queryByRole('heading', { name: '航路の紹介' })).toBeNull();
        rerender(<RouteDetailPage record={{ ...fullRecord(), description: ' \n\n ' }} related={[]} />);
        expect(screen.queryByRole('heading', { name: '航路の紹介' })).toBeNull();
    });

    it('季節運航などの note をバッジで示す', () => {
        render(<RouteDetailPage record={{ ...fullRecord(), note: 'season' }} related={[]} />);
        expect(compact(document.querySelector('.route-detail-badges')?.textContent)).toContain('季節運航');
    });

    it('ページ内のリンクはすべて絶対パスか外部 URL（/route/x/ 配下で相対リンクが壊れないように）', () => {
        render(<RouteDetailPage record={fullRecord()} related={[relatedRecord]} />);
        const hrefs = [...document.querySelectorAll('a[href]')].map((element) => element.getAttribute('href') ?? '');
        expect(hrefs.length).toBeGreaterThan(0);
        for (const href of hrefs) {
            expect(href.startsWith('/') || href.startsWith('http'), href).toBe(true);
        }
    });
});
