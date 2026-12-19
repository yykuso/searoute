/**
 * 地図に表示するものの切り替え（右上の2つのボタン）
 * - 航路（#route-filter-control）: 航路の種類・港・周遊船と、航路の絞り込み
 * - 地図（#layers-control）: 地図の種類（ラジオ）と、重ねて表示（チェックボックス）
 */
import { useEffect, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { AnalyticsPort } from '../../application/ports';
import type { MapViewModel } from '../../application/viewModels/mapViewModel';
import { isRouteFilterActive } from '../../application/viewModels/routeFilterViewModel';
import type { RouteFilterViewModel } from '../../application/viewModels/routeFilterViewModel';
import type { LayersConfig } from '../../config/layerConfig';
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

interface LayerEntry {
    name?: string;
    id?: number;
    visible?: boolean;
}

/** 外部から有効化されたレイヤーの通知（同じレイヤーの再有効化も区別できるよう毎回別オブジェクト） */
export interface LayerEnabledNotice {
    layerId: string;
}

/** 共有URL復元・検索欄の航路候補などで外部から有効化されたレイヤー（チェック状態の同期用） */
export interface LayerSelectionStore {
    markEnabled(layerId: string): void;
    /** 直近に有効化されたレイヤー（まだなければ null） */
    getSnapshot(): LayerEnabledNotice | null;
    subscribe(listener: () => void): () => void;
}

export function createLayerSelectionStore(): LayerSelectionStore {
    let latest: LayerEnabledNotice | null = null;
    const listeners = new Set<() => void>();
    return {
        markEnabled(layerId) {
            if (!layerId) return;
            latest = { layerId };
            listeners.forEach((listener) => listener());
        },
        getSnapshot: () => latest,
        subscribe(listener) {
            listeners.add(listener);
            return () => { listeners.delete(listener); };
        },
    };
}

export interface LayerControlProps {
    routeContainer: HTMLElement;
    baseContainer: HTMLElement;
    layers: LayersConfig;
    defaultBaseLayer: number | null;
    mapViewModel: Pick<MapViewModel, 'changeBaseMap' | 'setLayerEnabled'>;
    analytics: AnalyticsPort;
    routeFilterViewModel: RouteFilterViewModel;
    externalSelection?: LayerSelectionStore;
}

function getNumericId(layerConfig: LayerEntry | number): number {
    return Number((layerConfig as LayerEntry).id || layerConfig);
}

/** 初期状態（旧 setInitialState と同じ規則でチェック対象を決める） */
function resolveInitialSelection(layers: LayersConfig, defaultBaseLayer: number | null) {
    let baseLayerId: string | null = null;
    // 旧実装（options.defaultBaseLayer || null）と同様に 0（空の地図）は未指定扱いにし、先頭のベースマップを選ぶ
    let baseMap = defaultBaseLayer || null;
    Object.entries(layers.base ?? {}).forEach(([layerId, layerConfig]) => {
        const numericId = getNumericId(layerConfig);
        if (baseMap === null) {
            baseMap = numericId;
            baseLayerId = layerId;
        } else if (numericId === baseMap && baseLayerId === null) {
            baseLayerId = layerId;
        }
    });

    const checked = new Set<string>();
    (['overlay', 'geojson'] as const).forEach((groupType) => {
        Object.entries(layers[groupType] ?? {}).forEach(([layerId, layerConfig]) => {
            if (layerConfig.visible) checked.add(layerId);
        });
    });

    return { baseLayerId, baseMap, checked };
}

const emptySelection: LayerSelectionStore = createLayerSelectionStore();

export function LayerControl({ routeContainer, baseContainer, layers, defaultBaseLayer, mapViewModel, analytics, routeFilterViewModel, externalSelection = emptySelection }: LayerControlProps) {
    const { filters } = useViewModelState(routeFilterViewModel);
    const [initial] = useState(() => resolveInitialSelection(layers, defaultBaseLayer));
    const [baseLayerId, setBaseLayerId] = useState<string | null>(initial.baseLayerId);
    const [checkedLayers, setCheckedLayers] = useState<ReadonlySet<string>>(initial.checked);
    const externallyEnabled = useSyncExternalStore(externalSelection.subscribe, externalSelection.getSnapshot, externalSelection.getSnapshot);

    // 外部で有効化されたレイヤーにチェックを付ける（手で外したレイヤーは、再び有効化されるまでそのまま）
    useEffect(() => {
        if (!externallyEnabled) return;
        const { layerId } = externallyEnabled;
        setCheckedLayers((previous) => (previous.has(layerId) ? previous : new Set([...previous, layerId])));
    }, [externallyEnabled]);

    // 生成時に初期状態を地図へ反映する（旧実装はコントロール生成時に updateBaseMap / addOverLayer を呼んでいた）
    useEffect(() => {
        if (initial.baseMap !== null && initial.baseLayerId !== null) {
            mapViewModel.changeBaseMap(initial.baseMap);
        }
        initial.checked.forEach((layerId) => { void mapViewModel.setLayerEnabled(layerId, true); });
        // 初回のみ（初期状態は生成時に確定している）
    }, []);

    const handleBaseLayerChange = (layerId: string, layerConfig: LayerEntry) => {
        setBaseLayerId(layerId);
        mapViewModel.changeBaseMap(getNumericId(layerConfig));
        analytics.trackEvent('map_basemap_change', 'map', layerConfig.name || layerId);
    };

    const handleOverlayLayerChange = (layerId: string, layerConfig: LayerEntry, checked: boolean) => {
        setCheckedLayers((previous) => {
            const next = new Set(previous);
            if (checked) next.add(layerId); else next.delete(layerId);
            return next;
        });
        if (checked) {
            void mapViewModel.setLayerEnabled(layerId, true);
            analytics.trackEvent('map_overlayer_change', 'map', layerConfig.name || layerId);
        } else {
            void mapViewModel.setLayerEnabled(layerId, false);
            analytics.trackEvent('map_overlayer_change', 'map', layerConfig.name || layerId, 0);
        }
    };

    const renderTile = (groupType: GroupType, layerId: string, layerConfig: LayerEntry) => {
        const isBase = groupType === 'base';
        const tile = getLayerTile(layerId);
        return (
            <label className="layer-tile" key={layerId}>
                <input
                    type={isBase ? 'radio' : 'checkbox'}
                    id={layerId}
                    name={isBase ? 'mapStyle' : groupType}
                    checked={isBase ? baseLayerId === layerId : checkedLayers.has(layerId)}
                    onChange={(event) => {
                        if (isBase) handleBaseLayerChange(layerId, layerConfig);
                        else handleOverlayLayerChange(layerId, layerConfig, event.target.checked);
                    }}
                />
                <svg className="layer-tile-art" viewBox="0 0 60 60" aria-hidden="true">{tile.art}</svg>
                <span className="layer-tile-label">{tile.label ?? layerConfig.name ?? layerId}</span>
            </label>
        );
    };

    const renderGroup = (groupType: GroupType, extra?: ReactNode) => {
        const entries = layers[groupType] as Record<string, LayerEntry>;
        return (
            <div className="layer-group" role="group" aria-labelledby={`layer-group-${groupType}`} data-group={groupType}>
                <div className="layer-group-title" id={`layer-group-${groupType}`}>{GROUP_TITLES[groupType]}</div>
                <div className="layer-group-tiles">
                    {sortLayerIds(Object.keys(entries)).map((layerId) => renderTile(groupType, layerId, entries[layerId]))}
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
