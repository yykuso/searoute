// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDestinationViewModel } from '../../../src/application/viewModels/destinationViewModel';
import type { OverseasCountry } from '../../../src/domain/overseasCountry';
import { DestinationControl } from '../../../src/presentation/map/DestinationControl';

afterEach(cleanup);

const COUNTRIES: OverseasCountry[] = [
    { country: 'KR', bbox: [124, 33, 132, 38] },
    { country: 'TW', bbox: [118, 21, 122, 27] },
    { country: 'NZ', bbox: [166, -47, 184, -34] },
];

function setup({ search = '', loadCountries = async () => COUNTRIES } = {}) {
    const camera = { fitBounds: vi.fn() };
    const replaceState = vi.fn();
    const [enableLayer, closeDrawer] = [vi.fn(async () => {}), vi.fn()];
    const viewModel = createDestinationViewModel({
        repository: { loadCountries },
        camera,
        navigation: { getSearch: () => search, getPathname: () => '/', replaceState },
        enableLayer,
        closeDrawer,
        logger: { warn: vi.fn() },
    });
    const container = document.body.appendChild(document.createElement('div'));
    render(<DestinationControl container={container} viewModel={viewModel} />);
    const isOpen = () => container.querySelector('.map-panel')!.classList.contains('is-open');
    const open = () => act(async () => { fireEvent.mouseOver(container.querySelector('.map-panel-toggle')!); });
    const click = (name: string | RegExp) => act(async () => { fireEvent.click(screen.getByRole('button', { name })); });
    return { viewModel, camera, replaceState, enableLayer, closeDrawer, isOpen, open, click };
}

describe('DestinationControl', () => {
    it('はじめは日本の地域を出し、選ぶとパネルを閉じてそこへ移動する', async () => {
        const { open, click, isOpen, camera, enableLayer, closeDrawer } = setup();
        await open();
        expect(isOpen()).toBe(true);
        await click('瀬戸内');
        expect(isOpen()).toBe(false);
        expect(closeDrawer).toHaveBeenCalled();
        expect(enableLayer).not.toHaveBeenCalled();
        expect(camera.fitBounds).toHaveBeenCalledWith({ bbox: [131.8, 33.6, 134.6, 34.8], duration: 1500 });
    });

    it('海外は地域ごとに国を出し、選ぶと海外の航路を表示してその国へ移動する', async () => {
        const { open, click, isOpen, camera, enableLayer } = setup();
        await open();
        await click('アジア');
        const korea = screen.getByRole('button', { name: /韓国/ });
        expect(korea.textContent).toBe('韓国');
        expect(korea.querySelector('.country-flag')?.getAttribute('data-flag')).toBe('🇰🇷');
        expect(screen.queryByRole('button', { name: /ニュージーランド/ })).toBeNull();
        await click('オセアニア');
        await click(/ニュージーランド/);
        expect(isOpen()).toBe(false);
        expect(enableLayer).toHaveBeenCalled();
        expect(camera.fitBounds).toHaveBeenCalledWith({ bbox: [166, -47, 184, -34], duration: 1500 });
    });

    it('航路のある国がない地域のタブは出さない', async () => {
        const { open } = setup();
        await open();
        const tabs = [...screen.getByRole('group', { name: '地域' }).querySelectorAll('button')].map((tab) => tab.textContent);
        expect(tabs).toEqual(['日本', 'アジア', 'オセアニア']);
    });

    it('国の一覧は開くまで読まず、失敗したらもう一度読み込める', async () => {
        const loadCountries = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue(COUNTRIES);
        const { open, click } = setup({ loadCountries });
        expect(loadCountries).not.toHaveBeenCalled();
        await open();
        await click('アジア');
        await click('もう一度読み込む');
        expect(screen.getByRole('button', { name: /韓国/ })).toBeTruthy();
    });
});

describe('restoreFromUrl', () => {
    it('/?overseas=TW で開くとその国へ移動し、クエリを消す', async () => {
        const { viewModel, camera, replaceState } = setup({ search: '?overseas=TW' });
        await viewModel.restoreFromUrl();
        expect(camera.fitBounds).toHaveBeenCalledWith({ bbox: [118, 21, 122, 27], duration: 1500 });
        expect(replaceState).toHaveBeenCalledWith('/');
    });

    it.each(['', '?overseas=XX', '?overseas=<b>', '?share=route&routeId=1'])('%s では動かない', async (search) => {
        const { viewModel, camera, enableLayer, replaceState } = setup({ search });
        await viewModel.restoreFromUrl();
        expect(camera.fitBounds).not.toHaveBeenCalled();
        expect(enableLayer).not.toHaveBeenCalled();
        expect(replaceState).not.toHaveBeenCalled();
    });
});
