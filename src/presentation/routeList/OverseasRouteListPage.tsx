/**
 * 海外の国内航路の一覧
 * - OverseasRouteListPage（overseasRouteList.html）：地域と国の一覧。国を選ぶと、地域のページのその国の表へ移る
 * - OverseasRegionPage（overseasRouteList/<地域>.html）：国ごとの表。航路が多いので、画面の外の国は描画を後回しにする
 *   （.overseas-country。src/styles/tailwind.css）
 */
import { useMemo } from 'react';
import type { CSSProperties } from 'react';
import { buildOverseasMapPath } from '../../domain/overseasCountry';
import { regionLabel } from '../../domain/portPage';
import { groupRowsByRegion } from '../../domain/route';
import type { RouteColumn } from '../../domain/route';
import { countryAnchorId, overseasCountryPath, overseasRegionPath } from '../../domain/routeListPath';
import type { ListedRegion } from '../../domain/routeListPath';
import { OVERSEAS_ROUTE_LIST_PATH } from '../../domain/routePage';
import { WORLD_REGION_LABELS } from '../../domain/worldRegion';
import { useViewModelState } from '../hooks/useViewModelState';
import { CountryFlag } from '../common/CountryFlag';
import { HEADING_BAND_CLASS } from '../common/headingStyles';
import { FeedbackCallout, RouteListFrame, RouteListShell } from './RouteListFrame';
import type { RouteListPageViewModel } from './RouteListFrame';
import { RouteTable } from './RouteTable';
import type { RouteSearchState, RowModel } from './RouteTable';

const TITLE_SUFFIX = 'の国内フェリー・旅客船 航路一覧';

interface CountryRows<T> {
    country: string;
    rows: T[];
}

const countRows = (countries: Array<CountryRows<unknown>>) => countries.reduce((total, { rows }) => total + rows.length, 0);

const countText = (countries: Array<CountryRows<unknown>>) => (
    countries.length > 0 ? `掲載航路数：${countries.length}の国・地域、${countRows(countries)}件。` : ''
);

/** 国へのリンクの並び */
function CountryChips({ label, countries, hrefOf, hidden }: {
    label: string;
    countries: Array<CountryRows<unknown>>;
    hrefOf: (country: string) => string;
    hidden?: boolean;
}) {
    return (
        <nav aria-label={label} className="my-3 flex flex-wrap gap-2" hidden={hidden}>
            {countries.map(({ country, rows }) => (
                <a key={country} href={hrefOf(country)} className="rounded-full border border-(--rl-sea) bg-white px-3 py-1 text-(--rl-sea-ink) hover:bg-(--rl-sea-tint)">
                    <CountryFlag country={country} />
                    {`${regionLabel(country)} `}
                    <span className="text-sm text-gray-500">{rows.length}</span>
                </a>
            ))}
        </nav>
    );
}

export function OverseasRouteListPage({ viewModel }: { viewModel: RouteListPageViewModel }) {
    const { tables } = useViewModelState(viewModel);
    const groups = useMemo(() => groupRowsByRegion(tables.flatMap(({ rows }) => rows)), [tables]);
    return (
        <RouteListShell
            layer="seaRoute_overseas"
            trail={[{ label: '航路一覧', href: '/routeList' }]}
            crumb="海外の国内航路"
            title={`海外${TITLE_SUFFIX}`}
            intro={`海外の国の中だけを結ぶフェリー・旅客船の航路です。地域か国を選ぶと、航路の一覧へ移ります。${countText(groups.flatMap(({ countries }) => countries))}`}
        >
            {groups.map(({ region, countries }) => {
                const label = WORLD_REGION_LABELS[region];
                return (
                    <section key={region} id={region} className="mb-6">
                        <h2 className={`flex items-center justify-between gap-3 py-1.5 ${HEADING_BAND_CLASS}`}>
                            {`${label}（${countRows(countries)}）`}
                            <a
                                href={overseasRegionPath(region)}
                                aria-label={`${label}の航路をすべて見る`}
                                className="shrink-0 rounded-full border border-(--rl-sea-deep) bg-white px-3 py-0.5 text-sm font-normal hover:bg-(--rl-sea)"
                            >すべて見る</a>
                        </h2>
                        <CountryChips label={`${label}の国`} countries={countries} hrefOf={overseasCountryPath} />
                    </section>
                );
            })}
            <FeedbackCallout />
        </RouteListShell>
    );
}

function CountryTables({ countries, visibleColumns, search }: {
    countries: Array<CountryRows<RowModel>>;
    visibleColumns: RouteColumn[] | undefined;
    search: RouteSearchState;
}) {
    return countries.map(({ country, rows }) => (
        <section
            key={country}
            id={countryAnchorId(country)}
            className="overseas-country"
            style={{ '--rows': rows.length } as CSSProperties}
            hidden={Boolean(search.query) && !rows.some((row) => search.matchedRows.has(row))}
        >
            <div className={`overseas-country-head ${HEADING_BAND_CLASS}`}>
                <h2>
                    <CountryFlag country={country} />
                    {`${regionLabel(country)}（${rows.length}）`}
                </h2>
                <a href={buildOverseasMapPath(country)} aria-label={`${regionLabel(country)}の航路を地図で見る`}>地図で見る</a>
            </div>
            <RouteTable tableClassName="overseas-sea-route-table" infoClassName="information" visibleColumns={visibleColumns} rows={rows} search={search} />
        </section>
    ));
}

const countriesOf = (rows: RowModel[]) => groupRowsByRegion(rows).flatMap(({ countries }) => countries);

/** @param regions 一覧ページのある地域（載せている航路がある地域だけ） */
export function OverseasRegionPage({ region, regions, viewModel }: {
    region: ListedRegion;
    regions: ListedRegion[];
    viewModel: RouteListPageViewModel;
}) {
    const label = WORLD_REGION_LABELS[region];
    return (
        <RouteListFrame
            viewModel={viewModel}
            layer="seaRoute_overseas"
            trail={[{ label: '航路一覧', href: '/routeList' }, { label: '海外の国内航路', href: OVERSEAS_ROUTE_LIST_PATH }]}
            crumb={label}
            title={`${label}${TITLE_SUFFIX}`}
            subNav={(
                <nav aria-label="海外の地域" className="route-list-regions">
                    {regions.map((item) => (
                        <a key={item} href={overseasRegionPath(item)} aria-current={item === region ? 'page' : undefined}>{WORLD_REGION_LABELS[item]}</a>
                    ))}
                </nav>
            )}
            renderIntro={(rows) => `${label}の国の中だけを結ぶ航路を、国ごとに並べています。航路名を選ぶと、航路の詳細ページで地図・運航頻度・時刻表へのリンクを確認できます。${countText(countriesOf(rows))}`}
        >
            {({ rows, visibleColumns, search }) => {
                const countries = countriesOf(rows);
                return (
                    <>
                        <CountryChips label={`${label}の国`} countries={countries} hrefOf={(country) => `#${countryAnchorId(country)}`} hidden={Boolean(search.query)} />
                        <CountryTables countries={countries} visibleColumns={visibleColumns} search={search} />
                    </>
                );
            }}
        </RouteListFrame>
    );
}
