/**
 * 航路一覧の表（国内・国際・海外の各ページで共通）
 */
import { Fragment, memo } from 'react';
import type { ReactNode } from 'react';
import type { RouteTableState } from '../../application/viewModels/routeListViewModel';
import { createRouteSearchPattern, matchesRouteSearchText } from '../../domain/route';
import { buildRouteDetailPath } from '../../domain/routePage';
import type { RouteColumn, RouteRow } from '../../domain/route';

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

export interface RowModel {
    routeId: string;
    row: RouteRow;
    cells: CellModel[];
}

export interface TableModel {
    sourceId: string;
    visibleColumns: RouteColumn[];
    rows: RowModel[];
}

export function toTableModel({ sourceId, visibleColumns, rows }: RouteTableState): TableModel {
    return { sourceId, visibleColumns, rows: rows.map((row) => ({ routeId: row.routeId, row, cells: toCells(row, visibleColumns) })) };
}

export function matchesRow({ cells }: RowModel, query: string): boolean {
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

/** 検索の状態（一致した行は、ページ全体で 1 つの集合に持つ） */
export interface RouteSearchState {
    query: string;
    matchedRows: ReadonlySet<RowModel>;
}

export function RouteTable({ tableClassName, infoClassName, visibleColumns, rows, search: { query, matchedRows } }: {
    tableClassName: string;
    infoClassName: string;
    /** 読み込み前は undefined（全部の列見出しを出しておく） */
    visibleColumns: RouteColumn[] | undefined;
    rows: RowModel[];
    search: RouteSearchState;
}) {
    return (
        <table className={tableClassName}>
            <thead>
                <tr>
                    {HEADER_COLUMNS.map(({ column, className, label }) => {
                        const visible = !visibleColumns || visibleColumns.includes(column);
                        return (
                            <th key={column} className={column === 'info' ? infoClassName : className} style={visibleColumns ? { display: visible ? '' : 'none' } : undefined}>{label}</th>
                        );
                    })}
                </tr>
            </thead>
            <tbody>
                {rows.map((model, index) => {
                    const matched = matchedRows.has(model);
                    return (
                        <RouteTableRow
                            key={`${model.routeId}-${index}`}
                            model={model}
                            hidden={Boolean(query) && !matched}
                            highlightQuery={matched ? query : ''}
                        />
                    );
                })}
            </tbody>
        </table>
    );
}
