/**
 * 地図の表示内容（地図の種類・表示中のレイヤー）の ViewModel
 * 「何を表示するか」はここだけが持つ。画面のチェック状態も、共有 URL や検索からの有効化もすべてここを通す
 */
import { LAYERS_CONFIG } from '../../config/layerConfig';
import { mapStyle } from '../../config/mapStyles';
import { normalizeRouteSourceId } from '../../domain/routePage';
import type { SettingValue } from '../ports';

type GetSetting = (name: string) => string | null;
type SaveSetting = (name: string, value: SettingValue, days: number) => void;

/** 地図の種類・重ねて表示は、最後に開いてからこの日数で既定に戻す */
const MAP_DISPLAY_DAYS = 7;
/** 航路・港の保持日数。どちらも開くたびに延ばす */
const DATA_LAYER_DAYS = 30;

/** 保存された設定がないときに表示するレイヤー */
const DEFAULT_LAYERS = ['geojson_sea_route', 'geojson_port'];

const BASE_MAP_KEY = 'baseMap';
const OVERLAY_LAYERS_KEY = 'overlayLayers';
/** 航路・港のレイヤー。以前は重ねて表示のレイヤーもここに入れていた */
const DATA_LAYERS_KEY = 'currentLayer';
/** 地図の種類の以前のキー（開くたびに 30 日延ばしていた） */
const LEGACY_BASE_MAP_KEY = 'currentMap';

const isOverlayLayer = (layerId: string) => layerId.startsWith('tile');
/** 保存されたレイヤー。前のレイヤー名は今の名前に直し、重なりはまとめる */
const splitLayers = (value: string | null) => (value ? [...new Set(value.split(',').map(normalizeRouteSourceId))] : []);

export interface MapViewState {
    status: 'initializing' | 'ready';
    baseMap: number;
    /** 表示するレイヤー（地図への追加が終わる前でも、選んだ時点で含む） */
    enabledLayers: string[];
}

export interface MapViewModelOptions {
    /** Cookie 値の取得（SettingsStore.get を注入） */
    getCookieImpl?: GetSetting;
    /** Cookie への保存（SettingsStore.set を注入） */
    setCookieImpl?: SaveSetting;
    updateBaseMap?: (baseMap: number) => void;
    addOverLayer?: (layerId: string) => Promise<unknown>;
    removeOverLayer?: (layerId: string) => Promise<unknown>;
    /** 地図に追加済みか（追加済みなら追加し直さない） */
    isLayerActive?: (layerId: string) => boolean;
}

type Listener = (state: MapViewState) => void;

function createInitialState({ getCookieImpl }: { getCookieImpl: GetSetting }): MapViewState {
    const savedMap = getCookieImpl(BASE_MAP_KEY) ?? getCookieImpl(LEGACY_BASE_MAP_KEY);
    const savedDataLayers = splitLayers(getCookieImpl(DATA_LAYERS_KEY));
    const savedOverlays = getCookieImpl(OVERLAY_LAYERS_KEY);
    const savedLayers = [
        ...savedDataLayers.filter((layerId) => !isOverlayLayer(layerId)),
        ...(savedOverlays === null ? savedDataLayers.filter(isOverlayLayer) : splitLayers(savedOverlays)),
    ];

    const baseMap = savedMap ? parseInt(savedMap, 10) : mapStyle.EMPTY_MAP;
    const enabledLayers = savedLayers.length ? savedLayers : [...DEFAULT_LAYERS];

    return {
        status: 'initializing',
        baseMap,
        enabledLayers,
    };
}

export function createMapViewModel({
    getCookieImpl = () => null,
    setCookieImpl = () => {},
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

    function saveBaseMap(): void {
        setCookieImpl(BASE_MAP_KEY, state.baseMap, MAP_DISPLAY_DAYS);
    }

    function saveOverlayLayers(): void {
        setCookieImpl(OVERLAY_LAYERS_KEY, state.enabledLayers.filter(isOverlayLayer).join(','), MAP_DISPLAY_DAYS);
    }

    function saveDataLayers(): void {
        setCookieImpl(DATA_LAYERS_KEY, state.enabledLayers.filter((layerId) => !isOverlayLayer(layerId)).join(','), DATA_LAYER_DAYS);
    }

    /** 以前の形式の Cookie を移す。古い値が残ると、期限が切れたあとに復活してしまう */
    function migrateLegacySettings(): void {
        if (getCookieImpl(LEGACY_BASE_MAP_KEY) !== null) {
            if (getCookieImpl(BASE_MAP_KEY) === null) saveBaseMap();
            setCookieImpl(LEGACY_BASE_MAP_KEY, '', -1);
        }
        if (splitLayers(getCookieImpl(DATA_LAYERS_KEY)).some(isOverlayLayer)) {
            if (getCookieImpl(OVERLAY_LAYERS_KEY) === null) saveOverlayLayers();
            saveDataLayers();
        }
    }

    function initialize(): void {
        migrateLegacySettings();
        updateBaseMap(state.baseMap);
        state.status = 'ready';
        notify();
    }

    function applyBaseMap(nextBaseMap: number): void {
        state.baseMap = nextBaseMap;
        updateBaseMap(nextBaseMap);
        notify();
    }

    /** 利用者が地図の種類を切り替える */
    function changeBaseMap(nextBaseMap: number): void {
        if (state.baseMap === nextBaseMap) {
            return;
        }

        applyBaseMap(nextBaseMap);
        saveBaseMap();
    }

    /**
     * 地図の読み込み後に、保存されていた表示内容を地図へ反映する
     * 地図の種類が未選択（空の地図）なら先頭のものを選ぶ
     */
    async function showInitialLayers(): Promise<void> {
        if (state.baseMap) {
            saveBaseMap();
        } else {
            applyBaseMap(Object.values(LAYERS_CONFIG.base)[0].id);
        }
        const knownLayerIds = [...Object.keys(LAYERS_CONFIG.overlay), ...Object.keys(LAYERS_CONFIG.geojson)];
        state.enabledLayers = knownLayerIds.filter((layerId) => state.enabledLayers.includes(layerId));
        saveOverlayLayers();
        saveDataLayers();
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
            if (isOverlayLayer(layerId)) saveOverlayLayers();
            else saveDataLayers();
            notify();
        }
        await applyLayer(layerId, enabled);
    }

    // レイヤーごとに ON/OFF を直列に処理する。
    // 追加は非同期なので、並行させると完了前の OFF が「未追加」と判定されて無視される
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
