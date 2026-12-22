/**
 * 地図に表示するものの切り替え（右上の2つのボタン）
 * - 航路（#route-filter-control）: 航路の種類・港・周遊船と、航路の絞り込み
 * - 地図（#layers-control）: 地図の種類（ラジオ）と、重ねて表示（チェックボックス）
 */
import type { ReactNode } from 'react';
import type { AnalyticsPort } from '../../application/ports';
import type { MapViewModel } from '../../application/viewModels/mapViewModel';
import { isRouteFilterActive } from '../../application/viewModels/routeFilterViewModel';
import type { RouteFilterViewModel } from '../../application/viewModels/routeFilterViewModel';
import { LAYERS_CONFIG } from '../../config/layerConfig';
import { useViewModelState } from '../hooks/useViewModelState';
import { ControlPanel } from './ControlPanel';
import { RouteFilterOptions } from './RouteFilterOptions';
import { Icon } from '../common/Icon';
import { getLayerTile, sortLayerIds } from './layerTiles';

type GroupType = 'base' | 'overlay' | 'geojson';

const GROUP_TITLES: Record<GroupType, string> = {
    geojson: '航路・港',
    base: '地図の種類',
    overlay: '重ねて表示',
};

export interface LayerControlProps {
    routeContainer: HTMLElement;
    baseContainer: HTMLElement;
    mapViewModel: Pick<MapViewModel, 'getState' | 'subscribe' | 'changeBaseMap' | 'setLayerEnabled'>;
    analytics: AnalyticsPort;
    routeFilterViewModel: RouteFilterViewModel;
}

export function LayerControl({ routeContainer, baseContainer, mapViewModel, analytics, routeFilterViewModel }: LayerControlProps) {
    const { filters } = useViewModelState(routeFilterViewModel);
    const { baseMap, enabledLayers } = useViewModelState(mapViewModel);

    const selectBaseMap = (layerId: string) => {
        const { id, name } = LAYERS_CONFIG.base[layerId];
        mapViewModel.changeBaseMap(id);
        analytics.trackEvent('map_basemap_change', 'map', name);
    };

    const toggleLayer = (layerId: string, name: string, checked: boolean) => {
        void mapViewModel.setLayerEnabled(layerId, checked);
        if (checked) analytics.trackEvent('map_overlayer_change', 'map', name);
        else analytics.trackEvent('map_overlayer_change', 'map', name, 0);
    };

    const renderTile = (groupType: GroupType, layerId: string) => {
        const isBase = groupType === 'base';
        const { name } = LAYERS_CONFIG[groupType][layerId];
        const tile = getLayerTile(layerId);
        return (
            <label className="layer-tile" key={layerId}>
                <input
                    type={isBase ? 'radio' : 'checkbox'}
                    id={layerId}
                    name={isBase ? 'mapStyle' : groupType}
                    checked={isBase ? LAYERS_CONFIG.base[layerId].id === baseMap : enabledLayers.includes(layerId)}
                    onChange={(event) => {
                        if (isBase) selectBaseMap(layerId);
                        else toggleLayer(layerId, name, event.target.checked);
                    }}
                />
                <svg className="layer-tile-art" viewBox="0 0 60 60" aria-hidden="true">{tile.art}</svg>
                <span className="layer-tile-label">{tile.label ?? name}</span>
            </label>
        );
    };

    const renderGroup = (groupType: GroupType, extra?: ReactNode) => {
        return (
            <div className="layer-group" role="group" aria-labelledby={`layer-group-${groupType}`} data-group={groupType}>
                <div className="layer-group-title" id={`layer-group-${groupType}`}>{GROUP_TITLES[groupType]}</div>
                <div className="layer-group-tiles">
                    {sortLayerIds(Object.keys(LAYERS_CONFIG[groupType])).map((layerId) => renderTile(groupType, layerId))}
                </div>
                {extra}
            </div>
        );
    };

    return (
        <>
            <ControlPanel container={routeContainer} label="航路の表示切り替え" icon={<Icon className="fa-solid fa-route fa-lg" />} marked={isRouteFilterActive(filters)}>
                {renderGroup('geojson', <RouteFilterOptions viewModel={routeFilterViewModel} />)}
            </ControlPanel>
            <ControlPanel container={baseContainer} label="地図の表示切り替え" icon={<Icon className="fa-solid fa-layer-group fa-lg" />}>
                {renderGroup('base')}
                {renderGroup('overlay')}
            </ControlPanel>
        </>
    );
}
