/**
 * 地図の表示内容（地図の種類・表示中のレイヤー）の ViewModel
 * 「何を表示するか」はここだけが持つ。画面のチェック状態も、共有 URL や検索からの有効化もすべてここを通す
 */
import { LAYERS_CONFIG } from '../../config/layerConfig';
import { mapStyle } from '../../config/mapStyles';

type GetSetting = (name: string) => string | null;

export interface MapViewState {
    status: 'initializing' | 'ready';
    baseMap: number;
    /** 表示するレイヤー（地図への追加が終わる前でも、選んだ時点で含む） */
    enabledLayers: string[];
}

export interface MapViewModelOptions {
    /** Cookie 値の取得（SettingsStore.get を注入） */
    getCookieImpl?: GetSetting;
    updateBaseMap?: (baseMap: number) => void;
    addOverLayer?: (layerId: string) => Promise<unknown>;
    removeOverLayer?: (layerId: string) => Promise<unknown>;
    /** 地図に追加済みか（追加済みなら追加し直さない） */
    isLayerActive?: (layerId: string) => boolean;
}

type Listener = (state: MapViewState) => void;

function createInitialState({ getCookieImpl }: { getCookieImpl: GetSetting }): MapViewState {
    const savedMap = getCookieImpl('currentMap');
    const savedLayers = getCookieImpl('currentLayer');

    const baseMap = savedMap ? parseInt(savedMap, 10) : mapStyle.EMPTY_MAP;
    const enabledLayers = savedLayers ? savedLayers.split(',') : ['geojson_sea_route'];

    return {
        status: 'initializing',
        baseMap,
        enabledLayers,
    };
}

export function createMapViewModel({
    getCookieImpl = () => null,
    updateBaseMap = () => {},
    addOverLayer = async () => {},
    removeOverLayer = async () => {},
    isLayerActive = () => false,
}: MapViewModelOptions = {}) {
    const listeners = new Set<Listener>();
    const state = createInitialState({ getCookieImpl });

    function getState(): MapViewState {
        return {
            ...state,
            enabledLayers: [...state.enabledLayers],
        };
    }

    function notify(): void {
        const snapshot = getState();
        listeners.forEach((listener) => listener(snapshot));
    }

    function initialize(): void {
        updateBaseMap(state.baseMap);
        state.status = 'ready';
        notify();
    }

    function changeBaseMap(nextBaseMap: number): void {
        if (state.baseMap === nextBaseMap) {
            return;
        }

        state.baseMap = nextBaseMap;
        updateBaseMap(nextBaseMap);
        notify();
    }

    /**
     * 地図の読み込み後に、保存されていた表示内容を地図へ反映する
     * 地図の種類が未選択（空の地図）なら先頭のものを選ぶ
     */
    async function showInitialLayers(): Promise<void> {
        if (!state.baseMap) {
            changeBaseMap(Object.values(LAYERS_CONFIG.base)[0].id);
        }
        const knownLayerIds = [...Object.keys(LAYERS_CONFIG.overlay), ...Object.keys(LAYERS_CONFIG.geojson)];
        state.enabledLayers = knownLayerIds.filter((layerId) => state.enabledLayers.includes(layerId));
        notify();
        await Promise.all(state.enabledLayers.map((layerId) => applyLayer(layerId, true)));
    }

    /** レイヤーの表示を切り替える。状態はすぐ変わり、地図への反映が終わると resolve する */
    async function setLayerEnabled(layerId: string, enabled: boolean): Promise<void> {
        const isEnabled = state.enabledLayers.includes(layerId);
        if (!enabled && !isEnabled) return;

        if (enabled !== isEnabled) {
            state.enabledLayers = enabled
                ? [...state.enabledLayers, layerId]
                : state.enabledLayers.filter((id) => id !== layerId);
            notify();
        }
        await applyLayer(layerId, enabled);
    }

    // レイヤーごとに ON/OFF を直列に処理する。
    // 追加は地図が idle になるまで完了しないため、並行させると完了前の OFF が「未追加」と判定されて無視される
    const layerQueues = new Map<string, Promise<void>>();

    async function applyLayer(layerId: string, enabled: boolean): Promise<void> {
        const previous = layerQueues.get(layerId) ?? Promise.resolve();
        const current = previous.catch(() => {}).then(async () => {
            if (!enabled) await removeOverLayer(layerId);
            else if (!isLayerActive(layerId)) await addOverLayer(layerId);
        });
        layerQueues.set(layerId, current);
        try {
            await current;
        } finally {
            if (layerQueues.get(layerId) === current) {
                layerQueues.delete(layerId);
            }
        }
    }

    function subscribe(listener: Listener): () => boolean {
        listeners.add(listener);
        listener(getState());
        return () => listeners.delete(listener);
    }

    return {
        getState,
        initialize,
        changeBaseMap,
        showInitialLayers,
        setLayerEnabled,
        subscribe,
    };
}

export type MapViewModel = ReturnType<typeof createMapViewModel>;
