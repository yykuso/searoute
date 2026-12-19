/**
 * 航路パネルの絞り込み（運航状況・載せられる乗り物）
 * チェック状態は航路フィルター ViewModel（Cookie 復元・地図適用・永続化）と同期する
 */
import { useEffect } from 'react';
import { isRouteFilterActive } from '../../application/viewModels/routeFilterViewModel';
import type { RouteFilterViewModel } from '../../application/viewModels/routeFilterViewModel';
import type { RouteFilterGroup } from '../../domain/routeFilter';
import { useViewModelState } from '../hooks/useViewModelState';

interface FilterSection {
    group: RouteFilterGroup;
    title: string;
    items: { key: string; label: string }[];
}

const ROUTE_FILTER_SECTIONS: FilterSection[] = [
    {
        group: 'status',
        title: '運航',
        items: [
            { key: 'active', label: '就航中' },
            { key: 'season', label: '季節運航' },
            { key: 'suspend', label: '休止中' },
        ],
    },
    {
        group: 'carriage',
        title: '載せる',
        items: [
            { key: 'car', label: '自動車' },
            { key: 'bike', label: 'バイク' },
            { key: 'bicycle', label: '自転車' },
        ],
    },
];

export function RouteFilterOptions({ viewModel }: { viewModel: RouteFilterViewModel }) {
    const { filters } = useViewModelState(viewModel);

    // 生成時に Cookie から復元したフィルターを地図へ適用・保存する
    useEffect(() => {
        viewModel.initialize();
    }, [viewModel]);

    return (
        <div className="route-filter">
            {ROUTE_FILTER_SECTIONS.map(({ group, title, items }) => (
                <div className="route-filter-row" role="group" aria-label={title} key={group}>
                    <span className="route-filter-title" aria-hidden="true">{title}</span>
                    {items.map(({ key, label }) => (
                        <label className="route-filter-chip" key={key}>
                            <input
                                type="checkbox"
                                data-route-filter-group={group}
                                data-route-filter-key={key}
                                checked={(filters[group] as unknown as Record<string, boolean>)[key]}
                                onChange={(event) => viewModel.setFilter(group, key, event.target.checked)}
                            />
                            <span>{label}</span>
                        </label>
                    ))}
                    {/* 行を増やすとパネルの高さが変わってずれるので、最後の行の空きに出す */}
                    {group === 'carriage' && isRouteFilterActive(filters) ? (
                        <button type="button" className="route-filter-reset" aria-label="絞り込みを解除" onClick={() => viewModel.reset()}>解除</button>
                    ) : null}
                </div>
            ))}
        </div>
    );
}
