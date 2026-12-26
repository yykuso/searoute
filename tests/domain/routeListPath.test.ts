import { describe, expect, it } from 'vitest';
import { overseasCountryPath, parseRouteListPage, routeListTrail } from '../../src/domain/routeListPath';

describe('parseRouteListPage', () => {
    it.each([
        ['/routeList', { kind: 'domestic' }],
        ['/routeList.html', { kind: 'domestic' }],
        ['/internationalRouteList', { kind: 'international' }],
        ['/overseasRouteList', { kind: 'overseas' }],
        ['/overseasRouteList/', { kind: 'overseas' }],
        ['/overseasRouteList/latin-america', { kind: 'overseas-region', region: 'latin-america' }],
        ['/overseasRouteList/asia.html', { kind: 'overseas-region', region: 'asia' }],
    ])('%s', (pathname, page) => {
        expect(parseRouteListPage(pathname)).toEqual(page);
    });
});

describe('一覧へのリンク', () => {
    it('国は地域のページのその国の表へ。韓国だけは前からの #korea を使う', () => {
        expect(overseasCountryPath('KR')).toBe('/overseasRouteList/asia#korea');
        expect(overseasCountryPath('NO')).toBe('/overseasRouteList/europe#country-no');
    });

    it('航路詳細のパンくずは、海外の国内航路だけ国の段を足す', () => {
        expect(routeListTrail({ layer: 'seaRoute', routeId: '10101' }).map(({ href }) => href)).toEqual(['/routeList', '/routeList#domestic']);
        expect(routeListTrail({ layer: 'seaRoute_overseas', routeId: 'NO010101' })).toEqual([
            { label: '航路一覧', href: '/routeList' },
            { label: '海外の国内航路', href: '/overseasRouteList' },
            { label: 'ノルウェー', href: '/overseasRouteList/europe#country-no' },
        ]);
    });
});
