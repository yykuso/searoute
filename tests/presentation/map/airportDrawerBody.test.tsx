// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AirDestination, Airport } from '../../../src/domain/airRoute';
import { AirportDrawerBody } from '../../../src/presentation/map/DrawerBody';

afterEach(cleanup);
const airport = (id: string, nameJa: string, country: string): Airport => ({ id, iata: id, icao: id, name: id, nameJa, country, routeCount: 1, coordinates: [0, 0] });
const to = (id: string, nameJa: string, country: string, extra: Partial<AirDestination> = {}): AirDestination => ({ airport: airport(id, nameJa, country), airlines: [], unverified: false, ...extra });
const domestic = [to('HND', '東京国際空港', 'JP', { airlines: [{ name: '日本航空', seasonal: false }, { name: '全日本空輸', seasonal: true }] })];
const international = [
    to('LAX', 'ロサンゼルス国際空港', 'US'),
    to('ICN', '仁川国際空港', 'KR', { unverified: true }),
    to('GMP', '金浦国際空港', 'KR'),
];
const show = (destinations: { domestic: AirDestination[]; international: AirDestination[] }) => {
    const selectAirport = vi.fn();
    const { container } = render(<AirportDrawerBody status="ready" updated="2026-12-24" actions={{ selectAirport }} destinations={destinations} />);
    return { container, selectAirport };
};

describe('AirportDrawerBody', () => {
    it('最初は国内線を出し、国際線に切り替えられる', () => {
        const { container } = show({ domestic, international });
        expect(screen.getByRole('button', { name: '国内線（1）' }).getAttribute('aria-pressed')).toBe('true');
        expect(container.textContent).toContain('日本航空・全日本空輸（季節運航）');
        expect(container.textContent).toContain('2026年12月時点');
        expect(screen.queryByRole('button', { name: /仁川国際空港/ })).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: '国際線（3）' }));
        expect(screen.getByRole('button', { name: '国際線（3）' }).getAttribute('aria-pressed')).toBe('true');
        expect(screen.queryByRole('button', { name: /東京国際空港/ })).toBeNull();
    });

    it('国際線は行き先の多い国から、国ごとにまとめる。行き先を押すと選び直す', () => {
        const { selectAirport } = show({ domestic, international });
        fireEvent.click(screen.getByRole('button', { name: '国際線（3）' }));
        expect(screen.getAllByRole('heading').map(({ textContent }) => textContent)).toEqual(['韓国（2）', 'アメリカ合衆国（1）']);
        const incheon = screen.getByRole('button', { name: /仁川国際空港/ });
        expect(incheon.textContent).toContain('ICN');
        expect(incheon.textContent).toContain('未確認');
        fireEvent.click(incheon);
        expect(selectAirport).toHaveBeenCalledWith('ICN');
    });

    it('国内線がなければ国際線を出し、国内線は押せない', () => {
        show({ domestic: [], international });
        expect(screen.getByRole<HTMLButtonElement>('button', { name: '国内線（0）' }).disabled).toBe(true);
        expect(screen.getByRole('button', { name: /ロサンゼルス国際空港/ })).toBeTruthy();
    });

    it('読み込めなかったことを知らせる', () => {
        render(<AirportDrawerBody status="error" destinations={null} updated={null} actions={{ selectAirport: vi.fn() }} />);
        expect(screen.getByRole('status').textContent).toContain('路線を読み込めませんでした');
    });
});
