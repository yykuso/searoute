/**
 * 航路一覧の各ページに共通の枠
 * - RouteListShell：ヘッダー・種類のタブ・見出し・フッター
 * - RouteListFrame：RouteListShell に、検索欄・凡例・お問い合わせを足したもの（航路の表があるページ）
 */
import { useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { RouteColumn } from '../../domain/route';
import type { RoutePageLayer } from '../../domain/routePage';
import type { RouteListViewModel } from '../../application/viewModels/routeListViewModel';
import { useViewModelState } from '../hooks/useViewModelState';
import { Breadcrumbs } from '../common/Breadcrumbs';
import { HEADING_BAND_CLASS, PAGE_TITLE_CLASS } from '../common/headingStyles';
import { SiteFooter } from '../common/SiteFooter';
import { SiteHeader } from '../common/SiteHeader';
import { CONTACT_FORM_URL } from '../common/siteInfo';
import { matchesRow, toTableModel } from './RouteTable';
import type { RouteSearchState, RowModel } from './RouteTable';
import { RouteListTabs } from './RouteListTabs';

export type RouteListPageViewModel = Pick<RouteListViewModel, 'getState' | 'subscribe' | 'search' | 'reset'>;

/** 検索欄の下に固定する h2 */
export const STICKY_HEADING_CLASS = `sticky top-[calc(var(--rl-header-h)+var(--rl-search-h))] z-10 flex h-(--rl-h2-h) scroll-mt-[calc(var(--rl-header-h)+var(--rl-search-h))] items-center ${HEADING_BAND_CLASS}`;

interface RouteListShellProps {
    /** タブで選んだ状態にする種類 */
    layer: RoutePageLayer;
    trail: Array<{ label: string; href: string }>;
    /** パンくずに出すこのページの名前 */
    crumb: string;
    title: string;
}

/** @param subNav 種類のタブのすぐ下に置く、もう一段のタブ（海外の地域） */
export function RouteListShell({ layer, trail, crumb, title, subNav, intro, children }: RouteListShellProps & {
    subNav?: ReactNode;
    intro: string;
    children: ReactNode;
}) {
    return (
        <div className="route-list-page min-h-screen bg-white text-sm text-slate-800">
            <SiteHeader rootHref="/" current="routeList" />
            <div className="mx-auto max-w-300 px-3 pb-8">
                <div className="pt-3"><Breadcrumbs trail={trail} current={crumb} /></div>
                <RouteListTabs current={layer} />
                {subNav}
                <h1 className={PAGE_TITLE_CLASS}>{title}</h1>
                <p className="route-list-intro mb-3 max-w-3xl leading-relaxed text-slate-600">{intro}</p>
                {children}
            </div>
            <SiteFooter />
        </div>
    );
}

export function FeedbackCallout() {
    return (
        <div className="feedback-callout mb-4 w-fit max-w-full border-l-4 border-(--rl-sea-deep) bg-(--rl-sea-tint) px-3 py-2">
            <p className="leading-relaxed">
                データの追加・修正依頼や機能要望は{' '}
                <a href={CONTACT_FORM_URL} className="font-bold text-(--rl-sea-ink) hover:underline">お問い合わせフォーム</a>{' '}
                から送れます。
            </p>
        </div>
    );
}

const NO_ROWS: RowModel[] = [];

interface RouteListContent {
    rows: RowModel[];
    /** 読み込み前は undefined */
    visibleColumns: RouteColumn[] | undefined;
    search: RouteSearchState;
}

export function RouteListFrame({ viewModel, renderIntro, children, ...shellProps }: RouteListShellProps & {
    viewModel: RouteListPageViewModel;
    subNav?: ReactNode;
    renderIntro: (rows: RowModel[]) => string;
    children: (content: RouteListContent) => ReactNode;
}) {
    const state = useViewModelState(viewModel);
    const [searchText, setSearchText] = useState('');
    const composingRef = useRef(false);
    const inputRef = useRef<HTMLInputElement>(null);

    // 1 ページに出す表のデータは 1 種類だけ
    const table = useMemo(() => (state.tables[0] ? toTableModel(state.tables[0]) : null), [state.tables]);
    const rows = table?.rows ?? NO_ROWS;
    const matchedRows = useMemo(() => new Set(
        state.query ? rows.filter((model) => matchesRow(model, state.query)) : [],
    ), [rows, state.query]);
    const visibleCount = matchedRows.size;
    const searchMessage = state.query && visibleCount === 0 ? '見つかりませんでした。' : '';

    return (
        <RouteListShell {...shellProps} intro={renderIntro(rows)}>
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
            {rows.length > 0 && (
                <p className="route-legend mb-3 flex gap-3 text-xs text-slate-600">
                    <span className="route-legend-item route-legend-season">季節運航</span>
                    <span className="route-legend-item route-legend-suspend">運休</span>
                </p>
            )}
            <FeedbackCallout />
            {children({ rows, visibleColumns: table?.visibleColumns, search: { query: state.query, matchedRows } })}
        </RouteListShell>
    );
}
