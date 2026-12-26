/**
 * application 層のポート定義
 * 実装は adapters（外部システム）または presentation（UI）が提供し、entrypoints で注入する
 */
import type { OverseasCountry } from '../domain/overseasCountry';
import type { Airport, AirRoute } from '../domain/airRoute';
import type { RouteRow } from '../domain/route';
import type { RouteFilters } from '../domain/routeFilter';
import type { WikipediaLink } from '../domain/routePage';
import type {
    CruiseDetails,
    GeoJsonFeature,
    PortCollection,
    PortProperties,
    RouteDetails,
    RouteProperties,
} from '../domain/seaRoute';

export type LngLat = [number, number];

/** テンプレート文字列で連結される値（配列はカンマ区切りになる） */
export type SettingValue = string | number | boolean | readonly unknown[];

/** 設定の永続化（Cookie） */
export interface SettingsStore {
    get(name: string): string | null;
    set(name: string, value: SettingValue, days: number): void;
}

/** 航路詳細JSONの取得 */
export interface RouteDetailsRepository {
    loadRouteDetails(routeId: unknown, sourceId: string | null | undefined): Promise<RouteDetails>;
}

/** 観光周遊船の詳細JSONの取得（読めなければ null） */
export interface CruiseDetailsRepository {
    loadCruise(cruiseId: string): Promise<CruiseDetails | null>;
}

/** 航路一覧（lightweight JSON）の取得 */
export interface RouteListRepository {
    loadRouteRows(dataPath: string): Promise<RouteRow[]>;
}

/** 港湾データの取得 */
export interface PortRepository {
    getPorts(): Promise<PortCollection>;
}

/** 空港・航空路線データの取得 */
export interface AirRouteRepository {
    /** 空港（ID で引く） */
    getAirports(): Promise<Map<string, Airport>>;
    getRoutes(): Promise<AirRoute[]>;
    /** データの更新日（YYYY-MM-DD。読めなければ null） */
    getUpdated(): Promise<string | null>;
}

export interface GeocoderFeature {
    type: 'Feature';
    geometry: { type: 'Point'; coordinates: LngLat };
    place_name: string;
    properties: Record<string, unknown>;
    text: string;
    place_type: string[];
    center: LngLat;
}

/** 地名検索・逆ジオコーディング */
export interface GeocodingService {
    forwardGeocode(query: string): Promise<{ features: GeocoderFeature[] }>;
    reverseGeocode(lat: number | string, lng: number | string): Promise<string>;
}

export interface ShipImage {
    src: string;
    /** 画像を載せている Wikipedia 記事のタイトル */
    title: string;
    /** 画像ファイルの説明ページ（作者・ライセンスの詳細） */
    filePageUrl?: string;
    /** 作者（HTML を除いたテキスト） */
    artist?: string;
    /** ライセンス名（例: CC BY-SA 4.0） */
    license?: string;
    licenseUrl?: string;
}

/** 船・事業者画像の検索 */
export interface ImageSearchPort {
    /** 登録済み Wikipedia 記事の 1 つ目の画像（無ければ null） */
    findRouteImage(links: WikipediaLink[] | undefined): Promise<ShipImage | null>;
}

/** アクセス解析 */
export interface AnalyticsPort {
    trackEvent(eventName: string, category: string, label: unknown, value?: number): void;
}

/** ベースマップ・オーバーレイの切り替え */
export interface LayerPort {
    updateBaseMap(baseMap: number): void;
    addOverLayer(layerId: string): Promise<void>;
    removeOverLayer(layerId: string): Promise<void>;
    isLayerActive(layerId: string): boolean;
}

export interface ZoomToRouteParams {
    routeName?: string;
    routeId?: string | number;
    lineId?: string | number;
    sourceId: string;
}

export interface SharedRouteTarget {
    routeId: string | number;
    sourceId: string;
    lat?: number;
    lng?: number;
    zoom?: number;
}

/** 航路レイヤーの地図操作 */
export interface RouteMapPort {
    /** 共有URLの航路へ移動・強調し、該当フィーチャーを返す（なければ空配列） */
    focusSharedRoute(target: SharedRouteTarget): Promise<Array<GeoJsonFeature<RouteProperties>>>;
    zoomToRoute(params: ZoomToRouteParams): Promise<void>;
    zoomToRouteSection(routeId: string | number, lineId: string | number, sourceId: string): Promise<void>;
    removeRouteHighlight(): void;
    setRouteFilters(filters: RouteFilters): void;
}

/** 選んだ空港の路線の表示 */
export interface AirRouteMapPort {
    /** 選んだ空港から各行き先への弧を、国内線と国際線で色を分けて描く（前の弧は消す） */
    showRoutes(from: LngLat, destinations: { domestic: LngLat[]; international: LngLat[] }): void;
    clearRoutes(): void;
}

/** カメラ操作 */
export interface MapCameraPort {
    /** 詳細ドロワーを開く地点へ移動する（ドロワーを除いた範囲の中央に出す） */
    flyTo(options: { center: LngLat; zoom: number; duration?: number }): void;
    /** [西, 南, 東, 北] の範囲全体が入る位置へ移動する */
    fitBounds(options: { bbox: [number, number, number, number]; duration?: number }): void;
}

/** 海外の国内航路がある国の一覧 */
export interface OverseasCountryRepository {
    loadCountries(): Promise<OverseasCountry[]>;
}

/** 長押し・右クリック地点のピン */
export interface MarkerPort {
    showPin(lngLat: LngLat): void;
    clearPin(): void;
}

/** 現在URLと履歴 */
export interface NavigationPort {
    getSearch(): string;
    getPathname(): string;
    getHref(): string;
    replaceState(path: string): void;
}

export interface ClipboardPort {
    writeText(text: string): Promise<void>;
}

/** ローディング表示 */
export interface LoadingPort {
    show(): void;
    hide(): void;
}

export interface LoggerPort {
    warn(...args: unknown[]): void;
    error(...args: unknown[]): void;
}

/** タップ点の近くにある航路（切り替え候補） */
export interface NearbyRoute {
    properties: RouteProperties;
    sourceId: string;
}

/** 地図クリックで航路が選択されたときのイベント */
export interface RouteClickEvent {
    properties: RouteProperties;
    sourceId: string;
    lngLat?: { lat: number; lng: number };
    zoom: number;
    /** タップ点の近くに複数の航路があるときの候補（近い順、先頭は選択された航路） */
    nearbyRoutes?: NearbyRoute[];
}

/** 地図クリックで観光周遊船のピン（乗り場ごと）が選択されたときのイベント */
export interface CruiseClickEvent {
    portId: string;
    portName: string;
    /** その乗り場の周遊船（1 件以上） */
    cruiseIds: string[];
    coordinates: LngLat;
}

/** 地図クリックで港湾が選択されたときのイベント */
export interface PortClickEvent {
    properties: PortProperties;
    coordinates: LngLat;
}

/** 西・南・東・北 */
export type MapBounds = [number, number, number, number];

export interface EmbeddedMapPort {
    name: string;
    lon: number;
    lat: number;
    /** 港ページの地名の乗り場（紺で目立たせる） */
    here?: boolean;
}

/** 航路詳細ページ・港ページに埋め込む地図の中身 */
export interface EmbeddedMapOptions {
    /** 最初に表示する範囲 */
    bounds: MapBounds;
    /** 範囲が 1 点だけのときのズーム */
    singlePointZoom: number;
    /** 範囲に合わせるときに寄りすぎないようにする上限 */
    maxFitZoom?: number;
    /** 描く航路（layer は pmtiles のレイヤー名） */
    routes: Array<{ routeId: string; layer: string }>;
    lineWidth: number;
    ports: EmbeddedMapPort[];
}
