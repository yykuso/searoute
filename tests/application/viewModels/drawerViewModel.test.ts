import { describe, expect, it, vi } from 'vitest';
import { createDrawerViewModel } from '../../../src/application/viewModels/drawerViewModel';

describe('drawerViewModel', () => {
    it('routeコンテキスト設定で選択航路を保持する', () => {
        const viewModel = createDrawerViewModel();

        viewModel.setContext({ type: 'route', routeId: '12', sourceId: 'geojson_sea_route' });

        const state = viewModel.getState();
        expect(state.drawer.type).toBe('route');
        expect(state.selectedRoute).toEqual({ routeId: '12', sourceId: 'geojson_sea_route' });
        expect(state.coordinate).toBeNull();
    });

    it('coordコンテキスト設定で座標を保持する', () => {
        const viewModel = createDrawerViewModel();

        viewModel.setContext({ type: 'coord', lat: 35.6, lng: 139.7 });

        const state = viewModel.getState();
        expect(state.drawer.type).toBe('coord');
        expect(state.coordinate).toEqual({ lat: 35.6, lng: 139.7 });
        expect(state.selectedRoute).toBeNull();
    });

    it('open/closeで開閉状態が切り替わる', () => {
        const viewModel = createDrawerViewModel();

        viewModel.open({ type: 'port' });
        expect(viewModel.getState().drawer).toEqual({ type: 'port', isOpen: true });

        viewModel.close();
        expect(viewModel.getState().drawer).toEqual({ type: 'port', isOpen: false });
    });

    it('show/hide は中身と開閉状態を更新し、つないだ画面側の動きを呼ぶ', () => {
        const viewModel = createDrawerViewModel();
        const presenter = { show: vi.fn(), hide: vi.fn() };
        const detach = viewModel.attachPresenter(presenter);
        const content = { body: { kind: 'coord' as const, lat: '35', lng: '136', address: '' }, title: '35, 136' };

        viewModel.show(content, { keepHeight: true });
        expect(presenter.show).toHaveBeenCalledWith({ keepHeight: true });
        expect(viewModel.getState()).toMatchObject({ content, drawer: { isOpen: true } });

        viewModel.hide();
        expect(presenter.hide).toHaveBeenCalledOnce();
        expect(viewModel.getState().drawer.isOpen).toBe(false);

        detach();
        viewModel.show(content);
        expect(presenter.show).toHaveBeenCalledOnce();
        expect(viewModel.getState().drawer.isOpen).toBe(true);
    });
});
