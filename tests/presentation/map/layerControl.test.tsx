// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMapViewModel } from '../../../src/application/viewModels/mapViewModel';
import { createRouteFilterViewModel } from '../../../src/application/viewModels/routeFilterViewModel';
import { mapStyle } from '../../../src/config/mapStyles';
import { LayerControl } from '../../../src/presentation/map/LayerControl';

afterEach(cleanup);

function setup() {
    const [routeContainer, baseContainer] = [document.createElement('div'), document.createElement('div')];
    document.body.append(routeContainer, baseContainer);
    const mapViewModel = createMapViewModel({ getCookieImpl: (name) => (name === 'currentMap' ? String(mapStyle.GSI_STD_MAP) : null) });
    const analytics = { trackEvent: vi.fn() };
    render(
        <LayerControl
            routeContainer={routeContainer}
            baseContainer={baseContainer}
            mapViewModel={mapViewModel}
            analytics={analytics}
            routeFilterViewModel={createRouteFilterViewModel()}
        />,
    );
    const input = (id: string) => document.getElementById(id) as HTMLInputElement;
    return { mapViewModel, analytics, input };
}

describe('LayerControl', () => {
    it('ViewModel の表示内容をチェック状態に出し、ほかから有効にしたレイヤーにも追従する', () => {
        const { mapViewModel, input } = setup();
        expect(input('地理院 標準').checked).toBe(true);
        expect(input('geojson_sea_route').checked).toBe(true);
        expect(input('geojson_international_sea_route').checked).toBe(false);

        act(() => { void mapViewModel.setLayerEnabled('geojson_international_sea_route', true); });
        expect(input('geojson_international_sea_route').checked).toBe(true);
    });

    it('操作を ViewModel とアクセス解析へ伝える', () => {
        const { mapViewModel, analytics, input } = setup();
        fireEvent.click(input('geojson_sea_route'));
        expect(mapViewModel.getState().enabledLayers).toEqual(['geojson_port']);
        expect(analytics.trackEvent).toHaveBeenLastCalledWith('map_overlayer_change', 'map', '日本 国内航路', 0);

        fireEvent.click(input('OpenTopoMap'));
        expect(mapViewModel.getState().baseMap).toBe(mapStyle.OTM_MAP);
        expect(analytics.trackEvent).toHaveBeenLastCalledWith('map_basemap_change', 'map', 'OpenTopoMap');
    });
});
