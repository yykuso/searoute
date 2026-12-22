// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMapRouteFilterViewModel } from '../../../src/application/viewModels/routeFilterViewModel';
import { RouteFilterOptions } from '../../../src/presentation/map/RouteFilterOptions';

afterEach(cleanup);

function setup(cookies: Record<string, string> = {}) {
    const container = document.createElement('div');
    document.body.append(container);
    const settings = { get: vi.fn((name: string) => cookies[name] ?? null), set: vi.fn() };
    const applyToMap = vi.fn();
    const viewModel = createMapRouteFilterViewModel({ settings, applyToMap });
    viewModel.initialize();
    render(<RouteFilterOptions viewModel={viewModel} />, { container });
    const input = (key: string) => container.querySelector(`[data-route-filter-key="${key}"]`) as HTMLInputElement;
    return { container, settings, applyToMap, input };
}

describe('RouteFilterOptions', () => {
    it('既定値で初期化して地図へ適用・保存し、解除ボタンは出さない', () => {
        const { settings, applyToMap, input } = setup();
        expect(input('active').checked).toBe(true);
        expect(input('season').checked).toBe(true);
        expect(input('suspend').checked).toBe(false);
        expect(applyToMap).toHaveBeenCalled();
        expect(settings.set).toHaveBeenCalledWith('routeFilters', expect.any(String), 365);
        expect(screen.queryByRole('button', { name: '絞り込みを解除' })).toBeNull();
    });

    it('変更を地図・Cookie に反映し、既定値以外なら解除ボタンで戻せる', () => {
        const { settings, input } = setup();
        fireEvent.click(input('suspend'));
        expect(input('suspend').checked).toBe(true);
        expect(settings.set).toHaveBeenLastCalledWith('showSuspendedRoutes', 'true', 365);
        const saved = settings.set.mock.calls.filter(([name]) => name === 'routeFilters').pop()?.[1] as string;
        expect(JSON.parse(decodeURIComponent(saved))).toEqual({
            status: { active: true, season: true, suspend: true },
            carriage: { car: false, bike: false, bicycle: false },
        });
        
        fireEvent.click(screen.getByRole('button', { name: '絞り込みを解除' }));
        expect(input('suspend').checked).toBe(false);
        expect(settings.set).toHaveBeenLastCalledWith('showSuspendedRoutes', 'false', 365);
    });

    it('Cookie（旧キー routeFilterMode を含む）から状態を復元する', () => {
        const { input } = setup({ routeFilterMode: 'car' });
        expect(input('car').checked).toBe(true);
    });

    it('ラベルのクリックでも切り替わる', () => {
        const { input } = setup();
        fireEvent.click(screen.getByText('自転車'));
        expect(input('bicycle').checked).toBe(true);
    });
});
