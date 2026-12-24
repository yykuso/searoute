// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Airport } from '../../../src/domain/airRoute';
import { AirportDrawerBody } from '../../../src/presentation/map/DrawerBody';

afterEach(cleanup);
const airport = (id: string, nameJa: string, country: string): Airport => ({ id, iata: id, icao: id, name: id, nameJa, country, routeCount: 1, coordinates: [0, 0] });

describe('AirportDrawerBody', () => {
    it('国内と海外を分け、季節運航・未確認・国名を出す。行き先を押すと選び直す', () => {
        const selectAirport = vi.fn();
        const { container } = render(<AirportDrawerBody status="ready" updated="2026-12-24" actions={{ selectAirport }} destinations={{
            domestic: [{ airport: airport('HND', '東京国際空港', 'JP'), airlines: [{ name: '日本航空', seasonal: false }, { name: '全日本空輸', seasonal: true }], unverified: false }],
            international: [{ airport: airport('ICN', '仁川国際空港', 'KR'), airlines: [], unverified: true }],
        }} />);
        const text = container.textContent;
        expect(text).toContain('国内（1）');
        expect(text).toContain('日本航空・全日本空輸（季節運航）');
        expect(text).toContain('仁川国際空港韓国未確認');
        expect(text).toContain('2026年12月時点');
        fireEvent.click(screen.getByRole('button', { name: '仁川国際空港' }));
        expect(selectAirport).toHaveBeenCalledWith('ICN');
    });

    it('読み込めなかったことを知らせる', () => {
        render(<AirportDrawerBody status="error" destinations={null} updated={null} actions={{ selectAirport: vi.fn() }} />);
        expect(screen.getByRole('status').textContent).toContain('路線を読み込めませんでした');
    });
});
