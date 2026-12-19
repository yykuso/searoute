/**
 * 詳細情報ドロワー（#detail-drawer）
 * - 殻（クラス・インラインスタイル）は detailDrawerController が命令的に制御する
 * - タイトル・本文は drawerViewModel の content から描画する
 */
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { configureDrawerPresenter, executeDrawerAction, hideDrawer } from '../../application/viewModels/drawerViewModel';
import type { DrawerState } from '../../application/viewModels/drawerViewModel';
import { showToast } from '../common/toast';
import { useViewModelState } from '../hooks/useViewModelState';
import type { SubscribableViewModel } from '../hooks/useViewModelState';
import { DrawerBodyView, getDrawerAccentColor } from './DrawerBody';
import { applyTitleFit } from './fitTitle';
import { createDetailDrawerController } from './detailDrawerController';
import type { DetailDrawerController } from './detailDrawerController';
import { Icon } from '../common/Icon';

const DRAWER_CLASS = 'fixed z-50 bg-white shadow-xl border-slate-200 border transition-transform duration-300 ease-in-out w-full max-h-[30vh] left-0 bottom-0 rounded-t-2xl p-4 md:top-[calc(var(--rl-header-h)+env(safe-area-inset-top))] md:left-0 md:bottom-0 md:w-96 md:max-h-full md:rounded-none md:rounded-r-2xl md:p-6 translate-y-full md:translate-y-0 md:-translate-x-full flex flex-col overflow-hidden touch-pan-y';
/** 本文だけがスクロールする。PC はドロワーの余白（p-6）まで広げて、スクロールバーを右端に出す */
const CONTENT_CLASS = "min-h-0 flex-1 text-sm text-slate-700 space-y-2 before:block before:h-3 before:content-[''] max-md:after:block max-md:after:h-[env(safe-area-inset-bottom)] max-md:after:content-[''] md:-mr-6 md:-mb-6 md:pr-6 md:pb-6 md:overflow-y-auto";
const COPY_FEEDBACK_MS = 1500;

export interface DetailDrawerProps {
    viewModel: SubscribableViewModel<DrawerState>;
    /** 地図の初期スタイル読み込みが終わるまでは非表示（display:none） */
    ready: boolean;
    copyShareUrl: (onCopied: () => void, onFallback: (url: string) => void) => Promise<void>;
    /** テスト用に差し替え可能なコントローラー生成 */
    createController?: typeof createDetailDrawerController;
}

/** タイトル。長くて 1 行に入らないときは文字サイズを下げる（fitTitle.ts） */
function DrawerTitle({ viewModel }: { viewModel: SubscribableViewModel<DrawerState> }) {
    const { content } = useViewModelState(viewModel);
    const titleRef = useRef<HTMLSpanElement | null>(null);
    const title = content ? content.title ?? '詳細情報' : '詳細情報';

    useLayoutEffect(() => {
        const titleEl = titleRef.current;
        const container = titleEl?.closest('h2');
        if (!titleEl || !container) return;
        const fit = () => applyTitleFit(titleEl, container);
        fit();
        if (typeof ResizeObserver === 'undefined') return;
        // ドロワーの幅が変わったら測り直す
        let lastWidth = container.clientWidth;
        const observer = new ResizeObserver(() => {
            if (container.clientWidth === lastWidth) return;
            lastWidth = container.clientWidth;
            fit();
        });
        observer.observe(container);
        return () => observer.disconnect();
    }, [title]);

    return (
        <div>
            <span ref={titleRef} className="block">{title}</span>
            {content?.subtitle && <span className="block text-xs text-slate-500 font-normal leading-tight mt-0.5">{content.subtitle}</span>}
        </div>
    );
}

/** タイトル下の線。スクロールしても見えるように本文の外に置く */
function DrawerAccent({ viewModel }: { viewModel: SubscribableViewModel<DrawerState> }) {
    const { content } = useViewModelState(viewModel);
    if (!content) return null;
    return <div data-drawer-accent className="mx-4 h-1 shrink-0 rounded-md md:mx-0" style={{ background: getDrawerAccentColor(content.body) }}></div>;
}

function DrawerContent({ viewModel }: { viewModel: SubscribableViewModel<DrawerState> }) {
    const { content } = useViewModelState(viewModel);
    return content ? <DrawerBodyView body={content.body} /> : null;
}

/**
 * 地図タップの近くにある他の航路。ヘッダーの「他N件」ボタンを押すと一覧を出し、選ぶと切り替える
 */
export function NearbyRoutesMenu({ viewModel }: { viewModel: SubscribableViewModel<DrawerState> }) {
    const { content } = useViewModelState(viewModel);
    const [open, setOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement | null>(null);
    const body = content?.body;

    // 表示する航路が変わったら閉じる
    useEffect(() => { setOpen(false); }, [body]);

    // 一覧の外を押したら閉じる
    useEffect(() => {
        if (!open) return undefined;
        const onPointerDown = (event: Event) => {
            if (!menuRef.current?.contains(event.target as Node)) setOpen(false);
        };
        document.addEventListener('pointerdown', onPointerDown, true);
        return () => document.removeEventListener('pointerdown', onPointerDown, true);
    }, [open]);

    if (body?.kind !== 'route' || !body.nearbyRoutes || body.nearbyRoutes.length < 2) {
        return null;
    }
    const currentRouteId = String(body.properties.routeId);
    const others = body.nearbyRoutes.filter(route =>
        !(route.sourceId === body.sourceId && String(route.properties.routeId) === currentRouteId));
    if (others.length === 0) return null;

    return (
        <div className="relative self-start" ref={menuRef}>
            <button
                type="button"
                aria-label={`近くの航路（他${others.length}件）`}
                aria-expanded={open}
                className={`h-8 px-2.5 rounded-full text-xs font-bold whitespace-nowrap transition-colors ${open ? 'bg-sky-600 text-white' : 'bg-sky-100 text-sky-700 hover:bg-sky-200'}`}
                onClick={() => setOpen(value => !value)}
            >
                他{others.length}件
            </button>
            {open && (
                <div
                    className="absolute right-0 top-full mt-1 z-10 w-64 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white shadow-lg"
                    data-drawer-nodrag
                >
                    <p className="px-3 pt-2 pb-1 text-xs text-slate-500">近くの航路</p>
                    <ul className="max-h-40 overflow-y-auto overscroll-contain touch-pan-y pb-1">
                        {others.map(route => {
                            const { routeId, businessName, routeName, color } = route.properties;
                            return (
                                <li key={`${route.sourceId}:${String(routeId)}`}>
                                    <button
                                        type="button"
                                        className="w-full flex items-center gap-2 px-3 py-1.5 text-left hover:bg-slate-100"
                                        onClick={() => {
                                            setOpen(false);
                                            executeDrawerAction('select-nearby-route', { routeId: String(routeId), sourceId: route.sourceId });
                                        }}
                                    >
                                        <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color || '#000000' }}></span>
                                        <span className="min-w-0">
                                            <span className="block text-sm text-slate-800 truncate">{businessName || '航路'}</span>
                                            {routeName && <span className="block text-xs text-slate-500 truncate">{routeName}</span>}
                                        </span>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            )}
        </div>
    );
}

function ShareButton({ copyShareUrl }: Pick<DetailDrawerProps, 'copyShareUrl'>) {
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        if (!copied) return undefined;
        const timerId = setTimeout(() => setCopied(false), COPY_FEEDBACK_MS);
        return () => clearTimeout(timerId);
    }, [copied]);

    const share = () => {
        void copyShareUrl(
            () => {
                setCopied(true);
                showToast('URLをコピーしました');
            },
            (url) => {
                // フォールバック
                window.prompt('以下のURLをコピーしてください', url);
            },
        );
    };

    return (
        <button id="detail-drawer-share-btn" aria-label="URLをコピーして共有" className="self-start text-slate-400 hover:text-slate-700 text-2xl font-bold focus:outline-none" onClick={share}>
            <span className="bg-slate-200 hover:bg-slate-300 w-8 h-8 flex items-center justify-center rounded-full p-0 transition-colors">
                <Icon className={`fa-solid ${copied ? 'fa-check' : 'fa-share-nodes'} text-base cursor-pointer`} />
            </span>
        </button>
    );
}

export const DetailDrawer = memo(function DetailDrawer({ viewModel, ready, copyShareUrl, createController = createDetailDrawerController }: DetailDrawerProps) {
    const drawerRef = useRef<HTMLDivElement | null>(null);
    const contentRef = useRef<HTMLDivElement | null>(null);
    const gripRef = useRef<HTMLDivElement | null>(null);
    const controllerRef = useRef<DetailDrawerController | null>(null);

    // 地図生成前（iOS で初回タップを取りこぼさないよう load 前）に表示処理を登録する
    useLayoutEffect(() => {
        const drawer = drawerRef.current;
        if (!drawer) return undefined;
        const controller = createController({ drawer, content: contentRef.current, grip: gripRef.current });
        controllerRef.current = controller;
        configureDrawerPresenter({
            show: (_content, _title, _subtitle, options) => { controller.show(options); return true; },
            hide: () => { controller.hide(); return true; },
        });
        return () => {
            configureDrawerPresenter({});
            controller.dispose();
            controllerRef.current = null;
        };
    }, [createController]);

    return (
        <div id="detail-drawer" className={DRAWER_CLASS} style={{ display: ready ? undefined : 'none' }} ref={drawerRef}>
            <div id="sidebar-grip" className="mx-auto mt-2 mb-1 h-1 w-12 shrink-0 rounded-full bg-slate-300 md:hidden cursor-ns-resize" ref={gripRef}></div>
            <div className="flex shrink-0 items-center justify-between mx-4 mb-2">
                <h2 id="detail-drawer-title" className="min-w-0 flex-1 text-lg font-bold text-sky-700 wrap-break-word leading-tight">
                    <DrawerTitle viewModel={viewModel} />
                </h2>
                <div className="flex shrink-0 items-center gap-2 ml-2">
                    <NearbyRoutesMenu viewModel={viewModel} />
                    <ShareButton copyShareUrl={copyShareUrl} />
                    <button id="detail-drawer-close-btn" aria-label="詳細情報を閉じる" className="self-start text-slate-400 hover:text-slate-700 text-2xl font-bold focus:outline-none" onClick={() => hideDrawer()}>
                        <span className="bg-slate-200 hover:bg-slate-300 w-8 h-8 flex items-center justify-center rounded-full p-0 transition-colors">
                            <Icon className="fa-solid fa-xmark cursor-pointer" />
                        </span>
                    </button>
                </div>
            </div>
            <DrawerAccent viewModel={viewModel} />
            <div id="detail-drawer-content" className={CONTENT_CLASS} style={{ overscrollBehavior: 'none' }} ref={contentRef}>
                <DrawerContent viewModel={viewModel} />
            </div>
        </div>
    );
});
