import type { AirDestinations, Airport } from '../../domain/airRoute';
import type { ShareContext, ShareType } from '../../domain/shareContext';
import type { CruiseDetails, CruiseProperties, PortProperties, RouteDetails, RouteProperties } from '../../domain/seaRoute';
import type { PortDrawerInfo } from '../portDrawerInfo';
import type { NearbyRoute, ShipImage } from '../ports';

/** ドロワー本文の表示モデル（HTML/JSX への変換は presentation が行う） */
export type DrawerBody =
    | {
        kind: 'route';
        properties: RouteProperties;
        details: RouteDetails;
        sourceId: string;
        shipImage: ShipImage | null;
        /** 地図タップの近くにある航路（2件以上のときだけ。ヘッダーの一覧から切り替える） */
        nearbyRoutes?: NearbyRoute[];
    }
    | ({
        kind: 'port';
        properties: PortProperties;
        googleMapsUrl: string;
    } & PortDrawerInfo)
    | {
        kind: 'cruise';
        properties: CruiseProperties;
        details: CruiseDetails;
        /** 同じ乗り場の周遊船の件数（2 件以上なら一覧へ戻れる） */
        cruiseCount: number;
        portName: string | null;
    }
    | {
        kind: 'cruiseList';
        cruises: CruiseProperties[];
        portName: string | null;
    }
    | {
        kind: 'airport';
        airport: Airport;
        /** 路線の読み込み状態。読めたら destinations が入る */
        status: 'loading' | 'ready' | 'error';
        destinations: AirDestinations | null;
        /** データの更新日（YYYY-MM-DD） */
        updated: string | null;
    }
    | {
        kind: 'coord';
        lat: string;
        lng: string;
        address: string;
    };

export interface DrawerContent<TBody = DrawerBody> {
    body: TBody;
    title: string;
    subtitle?: string;
}

export interface DrawerState {
    drawer: {
        type: ShareType | null;
        isOpen: boolean;
    };
    selectedRoute: { routeId: string | number; sourceId: string } | null;
    coordinate: { lat: number; lng: number } | null;
    context: ShareContext | null;
    content: DrawerContent | null;
}

export interface ShowDrawerOptions {
    /** 開いたままなら今の高さを保って中身だけ入れ替える（ドロワーの中で移動し、地図が動かないとき） */
    keepHeight?: boolean;
}

/** 開閉の動き（アニメーション・高さ）を担う画面側の実装 */
export interface DrawerPresenter {
    show(options: ShowDrawerOptions): void;
    hide(): void;
    /** スマホで広げてあれば、地図が見えるよう開いたときの高さへ戻す */
    shrinkToMid(): void;
}

/** ドロワーの中のボタンから呼ぶ操作 */
export interface DrawerActions {
    zoomToRoute(routeId: string, sourceId: string): void;
    zoomToRouteSection(routeId: string, lineId: string, sourceId: string): void;
    /** 航路のレイヤーを表示して、その航路を開く */
    openRoute(routeId: string, sourceId: string): void;
    selectNearbyRoute(routeId: string, sourceId: string): void;
    showCruise(cruiseId: string): void;
    showCruiseList(): void;
    showCruisePort(): void;
    /** 行き先の空港へ移動して選び直す */
    selectAirport(airportId: string): void;
    close(): void;
}

type Listener = (state: DrawerState) => void;

function createInitialState(): DrawerState {
    return {
        drawer: {
            type: null,
            isOpen: false,
        },
        selectedRoute: null,
        coordinate: null,
        context: null,
        content: null,
    };
}

export function createDrawerViewModel() {
    const listeners = new Set<Listener>();
    const state = createInitialState();
    let presenter: DrawerPresenter | null = null;

    function getState(): DrawerState {
        return {
            drawer: { ...state.drawer },
            selectedRoute: state.selectedRoute ? { ...state.selectedRoute } : null,
            coordinate: state.coordinate ? { ...state.coordinate } : null,
            context: state.context ? { ...state.context } : null,
            content: state.content,
        };
    }

    function notify(): void {
        const snapshot = getState();
        listeners.forEach((listener) => listener(snapshot));
    }

    function setContext(context: ShareContext | null | undefined): DrawerState {
        state.context = context ? { ...context } : null;
        state.drawer.type = context?.type ?? state.drawer.type;

        if (context?.type === 'route') {
            state.selectedRoute = {
                routeId: context.routeId,
                sourceId: context.sourceId,
            };
            state.coordinate = null;
        } else if (context?.type === 'coord' || context?.type === 'port') {
            state.coordinate = {
                lat: context.lat,
                lng: context.lng,
            };
            state.selectedRoute = null;
        } else {
            state.selectedRoute = null;
            state.coordinate = null;
        }

        notify();
        return getState();
    }

    function setContent(content: DrawerContent | null): DrawerState {
        state.content = content;
        notify();
        return getState();
    }

    /** 表示中の本文を部分更新する（非同期で取得した画像・住所の反映用）。本文が差し替わっていれば無視する */
    function updateBody(target: DrawerBody, patch: Partial<DrawerBody>): boolean {
        if (!state.content || state.content.body !== target) {
            return false;
        }
        state.content = { ...state.content, body: { ...target, ...patch } as DrawerBody };
        notify();
        return true;
    }

    function open({ type }: { type?: ShareType } = {}): DrawerState {
        if (type) {
            state.drawer.type = type;
        } else if (state.context?.type) {
            state.drawer.type = state.context.type;
        }
        state.drawer.isOpen = true;
        notify();
        return getState();
    }

    function close(): DrawerState {
        state.drawer.isOpen = false;
        notify();
        return getState();
    }

    /** 開閉の動きを担う実装をつなぐ。戻り値で外す */
    function attachPresenter(nextPresenter: DrawerPresenter): () => void {
        presenter = nextPresenter;
        return () => {
            if (presenter === nextPresenter) presenter = null;
        };
    }

    /** 中身を入れてドロワーを開く */
    function show(content: DrawerContent, options: ShowDrawerOptions = {}): void {
        setContent(content);
        presenter?.show(options);
        open();
    }

    function hide(): void {
        presenter?.hide();
        close();
    }

    /** ドロワーの中の操作で地図を動かすとき、地図が見えるようにする */
    function revealMap(): void {
        presenter?.shrinkToMid();
    }

    function subscribe(listener: Listener): () => boolean {
        listeners.add(listener);
        listener(getState());
        return () => listeners.delete(listener);
    }

    return {
        getState,
        setContext,
        setContent,
        updateBody,
        open,
        close,
        attachPresenter,
        show,
        hide,
        revealMap,
        subscribe,
    };
}

export type DrawerViewModel = ReturnType<typeof createDrawerViewModel>;
