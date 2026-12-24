/**
 * 航路一覧ページ（routeList.html）
 * - 国内・国際・海外の国内の3テーブルを ViewModel の状態から描画
 * - キーワード検索で一致しない行を隠し、一致箇所をハイライト
 */
import { Fragment, memo, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { RouteListViewModel, RouteTableState } from '../../application/viewModels/routeListViewModel';
import { regionLabel } from '../../domain/portPage';
import { createRouteSearchPattern, groupRowsByRegion, matchesRouteSearchText } from '../../domain/route';
import { buildRouteDetailPath } from '../../domain/routePage';
import type { RouteColumn, RouteRegionGroup, RouteRow } from '../../domain/route';
import { WORLD_REGION_LABELS } from '../../domain/worldRegion';
import { useViewModelState } from '../hooks/useViewModelState';
import { HEADING_BAND_CLASS, PAGE_TITLE_CLASS } from '../common/headingStyles';
import { SiteFooter } from '../common/SiteFooter';
import { Breadcrumbs } from '../common/Breadcrumbs';
import { SiteHeader } from '../common/SiteHeader';
import { CONTACT_FORM_URL } from '../common/siteInfo';

const SEARCH_HIGHLIGHT_CLASS = 'route-search-highlight';

/** 一致箇所を <span class="route-search-highlight"> で囲む */
function highlightText(text: string, query: string): ReactNode {
    const regex = createRouteSearchPattern(query);
    const nodes: ReactNode[] = [];
    let lastIndex = 0;
    let match = regex.exec(text);
    while (match) {
        nodes.push(text.slice(lastIndex, match.index));
        nodes.push(<span key={match.index} className={`${SEARCH_HIGHLIGHT_CLASS} rounded-sm bg-yellow-200`}>{match[0]}</span>);
        lastIndex = regex.lastIndex;
        if (match[0] === '') regex.lastIndex++;
        match = regex.exec(text);
    }
    if (lastIndex === 0) return text;
    nodes.push(text.slice(lastIndex));
    return nodes.map((node, index) => <Fragment key={index}>{node}</Fragment>);
}

/** 列ごとの見出し（class は旧 HTML のまま。国際・海外テーブルの情報列は "information"） */
const HEADER_COLUMNS: Array<{ column: RouteColumn; className: string; label: string }> = [
    { column: 'routeId', className: 'route-id', label: '航路ID' },
    { column: 'businessName', className: 'business-name', label: '事業者名' },
    { column: 'routeName', className: 'route-name', label: '航路名' },
    { column: 'info', className: 'info', label: '情報' },
    { column: 'shipName', className: 'ship-name', label: '船名' },
    { column: 'url', className: 'url', label: '時刻表' },
];

const COLUMN_LABELS = Object.fromEntries(HEADER_COLUMNS.map(({ column, label }) => [column, label])) as Record<RouteColumn, string>;

interface CellModel {
    column: RouteColumn;
    text: string;
    href?: string;
    external?: boolean;
}

function toCells(row: RouteRow, visibleColumns: RouteColumn[]): CellModel[] {
    return visibleColumns.map((column) => {
        if (column === 'routeName') {
            return {
                column,
                text: row.routeName || '-',
                href: buildRouteDetailPath(row.routeId),
            };
        }
        if (column === 'url') {
            return row.url ? { column, text: 'リンク', href: row.url, external: true } : { column, text: '-' };
        }
        return { column, text: row[column] || '-' };
    });
}

interface RowModel {
    routeId: string;
    row: RouteRow;
    cells: CellModel[];
}

interface TableModel {
    selector: string;
    visibleColumns: RouteColumn[];
    rows: RowModel[];
    /** 海外の国内航路だけ：地域 → 国の見出しで区切る */
    regions: Array<RouteRegionGroup<RowModel>> | null;
}

const OVERSEAS_TABLE_CLASS = 'overseas-sea-route-table';

/** 国の見出しの id。韓国は、韓国だけの表だったころのリンク（#korea）を残す */
const countryAnchorId = (country: string) => (country === 'KR' ? 'korea' : `country-${country.toLowerCase()}`);

function toTableModel({ selector, visibleColumns, rows }: RouteTableState): TableModel {
    const models = rows.map((row) => ({ routeId: row.routeId, row, cells: toCells(row, visibleColumns) }));
    return { selector, visibleColumns, rows: models, regions: selector === `.${OVERSEAS_TABLE_CLASS} tbody` ? groupRowsByRegion(models) : null };
}

function matchesRow({ cells }: RowModel, query: string): boolean {
    return cells.some((cell) => matchesRouteSearchText(cell.text, query));
}

/** 1行。検索語は一致した行にだけ渡す（一致しない行は 1 文字ごとに描き直さない） */
const RouteTableRow = memo(function RouteTableRow({ model: { row, cells }, hidden, highlightQuery }: {
    model: RowModel;
    hidden: boolean;
    highlightQuery: string;
}) {
    let className: string | undefined;
    if (row.note === 'season') {
        className = 'season-row';
    } else if (row.note === 'suspend') {
        className = 'suspend-row';
    }

    return (
        <tr className={className} style={hidden ? { display: 'none' } : undefined}>
            {cells.map((cell) => {
                const content = highlightQuery && matchesRouteSearchText(cell.text, highlightQuery)
                    ? highlightText(cell.text, highlightQuery)
                    : cell.text;
                // data-label はスマホのカード表示で項目名に、data-empty は「-」のセルを隠すのに使う（src/styles/tailwind.css）
                const cellProps = {
                    'data-label': COLUMN_LABELS[cell.column],
                    'data-column': cell.column,
                    'data-empty': !cell.href && cell.text === '-' ? 'true' : undefined,
                };
                if (cell.href) {
                    return (
                        <td key={cell.column} {...cellProps}>
                            {cell.external
                                ? <a href={cell.href} target="_blank" rel="noopener noreferrer">{content}</a>
                                : <a href={cell.href}>{content}</a>}
                        </td>
                    );
                }
                return <td key={cell.column} {...cellProps}>{content}</td>;
            })}
        </tr>
    );
});

/** 海外の表の区切り（地域・国の見出し） */
function GroupHeadingRow({ kind, id, label, count, colSpan, hidden }: {
    kind: 'region' | 'country';
    id: string;
    label: string;
    count: number;
    colSpan: number;
    hidden: boolean;
}) {
    return (
        <tr id={id} className={`${kind}-row`} style={hidden ? { display: 'none' } : undefined}>
            <th colSpan={colSpan} scope="rowgroup">{`${label}（${count}）`}</th>
        </tr>
    );
}

function RouteTable({ tableClassName, infoClassName, table, query, matchedRows }: {
    tableClassName: string;
    infoClassName: string;
    table: TableModel | undefined;
    query: string;
    matchedRows: ReadonlySet<RowModel>;
}) {
    const renderRows = (rows: RowModel[]) => rows.map((model, index) => {
        const matched = matchedRows.has(model);
        return (
            <RouteTableRow
                key={`${model.row.routeId}-${index}`}
                model={model}
                hidden={Boolean(query) && !matched}
                highlightQuery={matched ? query : ''}
            />
        );
    });
    const isHidden = (rows: RowModel[]) => Boolean(query) && !rows.some((model) => matchedRows.has(model));

    return (
        <table className={tableClassName}>
            <thead>
                <tr>
                    {HEADER_COLUMNS.map(({ column, className, label }) => {
                        const visible = !table || table.visibleColumns.includes(column);
                        return (
                            <th key={column} className={column === 'info' ? infoClassName : className} style={table ? { display: visible ? '' : 'none' } : undefined}>{label}</th>
                        );
                    })}
                </tr>
            </thead>
            <tbody>
                {table && !table.regions && renderRows(table.rows)}
                {table?.regions?.map(({ region, countries }) => {
                    const regionRows = countries.flatMap(({ rows }) => rows);
                    const colSpan = table.visibleColumns.length;
                    return (
                        <Fragment key={region}>
                            <GroupHeadingRow kind="region" id={region} label={WORLD_REGION_LABELS[region]} count={regionRows.length} colSpan={colSpan} hidden={isHidden(regionRows)} />
                            {countries.map(({ country, rows }) => (
                                <Fragment key={country}>
                                    <GroupHeadingRow kind="country" id={countryAnchorId(country)} label={regionLabel(country)} count={rows.length} colSpan={colSpan} hidden={isHidden(rows)} />
                                    {renderRows(rows)}
                                </Fragment>
                            ))}
                        </Fragment>
                    );
                })}
            </tbody>
        </table>
    );
}

const TABLES = [
    { title: '国内航路', shortLabel: '国内', anchorId: 'domestic', tableClassName: 'sea-route-table', infoClassName: 'info' },
    { title: '国際航路', shortLabel: '国際', anchorId: 'international', tableClassName: 'international-sea-route-table', infoClassName: 'information' },
    { title: '海外の国内航路', shortLabel: '海外', anchorId: 'overseas', tableClassName: OVERSEAS_TABLE_CLASS, infoClassName: 'information' },
];

/** 海外の表の地域へ飛ぶチップ。地域が 1 つのときは出さない */
function RegionJump({ regions }: { regions: Array<RouteRegionGroup<RowModel>> }) {
    if (regions.length < 2) return null;
    return (
        <nav aria-label="海外の地域" className="region-jump my-2 flex flex-wrap gap-2">
            {regions.map(({ region, countries }) => (
                <a key={region} href={`#${region}`} className="rounded-full border border-(--rl-sea) bg-(--rl-sea-tint) px-3 py-1 text-(--rl-sea-ink) hover:bg-(--rl-sea)">
                    {`${WORLD_REGION_LABELS[region]} ${countries.reduce((total, { rows }) => total + rows.length, 0)}件`}
                </a>
            ))}
        </nav>
    );
}

const ROUTE_LIST_INTRO = '日本全国のフェリー・旅客船・高速船の航路を、事業者名・航路名・船名で一覧にしています。'
    + '航路名を選ぶと、航路の詳細ページで地図・運航頻度・時刻表（運航事業者の公式サイト）へのリンクを確認できます。';

/** 「掲載航路数：国内航路 N件、…」。データが無い（開発サーバーで未取得など）ときは空 */
function routeCountText(tables: RouteTableState[]): string {
    const counts = TABLES.flatMap(({ title, tableClassName }) => {
        const count = tables.find((table) => table.selector === `.${tableClassName} tbody`)?.rows.length ?? 0;
        return count > 0 ? [`${title} ${count}件`] : [];
    });
    return counts.length > 0 ? `掲載航路数：${counts.join('、')}。` : '';
}

export function RouteListPage({ viewModel }: {
    viewModel: Pick<RouteListViewModel, 'getState' | 'subscribe' | 'search' | 'reset'>;
}) {
    const state = useViewModelState(viewModel);
    const [searchText, setSearchText] = useState('');
    const composingRef = useRef(false);
    const inputRef = useRef<HTMLInputElement>(null);

    const tables = useMemo(() => state.tables.map(toTableModel), [state.tables]);
    const matchedRows = useMemo(() => new Set(
        state.query ? tables.flatMap((table) => table.rows.filter((model) => matchesRow(model, state.query))) : [],
    ), [tables, state.query]);

    const findTable = (tableClassName: string) => tables.find((table) => table.selector === `.${tableClassName} tbody`);
    const visibleCount = matchedRows.size;
    // ジャンプ用チップ：データのある表だけ。件数は検索に関係なく全行数
    const jumpTargets = TABLES.flatMap(({ shortLabel, anchorId, tableClassName }) => {
        const count = findTable(tableClassName)?.rows.length ?? 0;
        return count > 0 ? [{ shortLabel, anchorId, count }] : [];
    });
    const searchMessage = state.query && visibleCount === 0 ? '見つかりませんでした。' : '';

    return (
        <div className="route-list-page min-h-screen bg-white text-sm text-slate-800">
            <SiteHeader rootHref="./" current="routeList" />
            <div className="mx-auto max-w-300 px-3 pb-8">
                <div className="pt-3"><Breadcrumbs trail={[]} current="航路一覧" /></div>
                <h1 className={PAGE_TITLE_CLASS}>フェリー・旅客船 航路一覧</h1>
                <p className="route-list-intro mb-3 max-w-3xl leading-relaxed text-slate-600">
                    {ROUTE_LIST_INTRO}
                    {routeCountText(state.tables)}
                </p>
                <div className="sbox sticky top-(--rl-header-h) z-20 flex h-(--rl-search-h) items-center gap-3 bg-white">
                    <div className="sbox-inner w-full max-w-md">
                        <form role="search" className="relative" onSubmit={(event) => event.preventDefault()}>
                            <input
                                type="search"
                                id="searchbox"
                                ref={inputRef}
                                placeholder="検索キーワードを入力"
                                className="w-full rounded-full border border-slate-300 bg-white py-2 pr-10 pl-4 text-base outline-none focus:border-(--rl-sea-deep) focus:ring-2 focus:ring-(--rl-sea) [&::-webkit-search-cancel-button]:appearance-none"
                                value={searchText}
                                onChange={(event) => {
                                    const { value } = event.target;
                                    setSearchText(value);
                                    if (!composingRef.current) viewModel.search(value);
                                }}
                                onCompositionStart={() => { composingRef.current = true; }}
                                onCompositionEnd={(event) => {
                                    composingRef.current = false;
                                    viewModel.search(event.currentTarget.value);
                                }}
                            />
                            {searchText && (
                                <button
                                    type="button"
                                    aria-label="検索語を消去"
                                    className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                                    onClick={() => {
                                        setSearchText('');
                                        viewModel.reset();
                                        inputRef.current?.focus();
                                    }}
                                >✕</button>
                            )}
                        </form>
                    </div>
                    {state.query && visibleCount > 0 && <p aria-live="polite" className="shrink-0 text-slate-600">{visibleCount}件</p>}
                    <p id="search-message" className="shrink-0 text-xs text-red-600">{searchMessage}</p>
                </div>
                {jumpTargets.length > 0 && (
                    <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                        <nav aria-label="航路の種類" className="route-jump flex flex-wrap gap-2">
                            {jumpTargets.map(({ shortLabel, anchorId, count }) => (
                                <a key={anchorId} href={`#${anchorId}`} className="rounded-full border border-(--rl-sea) bg-(--rl-sea-tint) px-3 py-1 text-(--rl-sea-ink) hover:bg-(--rl-sea)">{shortLabel} {count}件</a>
                            ))}
                        </nav>
                        <p className="route-legend flex gap-3 text-xs text-slate-600">
                            <span className="route-legend-item route-legend-season">季節運航</span>
                            <span className="route-legend-item route-legend-suspend">運休</span>
                        </p>
                    </div>
                )}
                <div className="feedback-callout mb-4 w-fit max-w-full border-l-4 border-(--rl-sea-deep) bg-(--rl-sea-tint) px-3 py-2">
                    <p className="leading-relaxed">
                        データの追加・修正依頼や機能要望は{' '}
                        <a href={CONTACT_FORM_URL} className="font-bold text-(--rl-sea-ink) hover:underline">お問い合わせフォーム</a>{' '}
                        から送れます。
                    </p>
                </div>
                {TABLES.map(({ title, anchorId, tableClassName, infoClassName }) => (
                    <Fragment key={tableClassName}>
                        <h2 id={anchorId} className={`sticky top-[calc(var(--rl-header-h)+var(--rl-search-h))] z-10 flex h-(--rl-h2-h) scroll-mt-[calc(var(--rl-header-h)+var(--rl-search-h))] items-center ${HEADING_BAND_CLASS}`}>{title}</h2>
                        {tableClassName === OVERSEAS_TABLE_CLASS && <RegionJump regions={findTable(tableClassName)?.regions ?? []} />}
                        <RouteTable
                            tableClassName={tableClassName}
                            infoClassName={infoClassName}
                            table={findTable(tableClassName)}
                            query={state.query}
                            matchedRows={matchedRows}
                        />
                    </Fragment>
                ))}
            </div>
            <SiteFooter />
        </div>
    );
}
