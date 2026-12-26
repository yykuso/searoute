import { mapStyle } from './mapStyles';

export interface BaseLayerEntry {
    id: number;
    name: string;
}

export interface OverlayLayerEntry {
    name: string;
}

export interface LayersConfig {
    base: Record<string, BaseLayerEntry>;
    overlay: Record<string, OverlayLayerEntry>;
    geojson: Record<string, OverlayLayerEntry>;
}

/** 地図に表示できるレイヤーの一覧。ここに足すとレイヤーコントロールに出る（どれを表示中かは mapViewModel が持つ） */
export const LAYERS_CONFIG: LayersConfig = {
    // ベースレイヤー（背景地図）
    base: {
        'OSM Custom': {
            id: mapStyle.OSM_CUSTOM_MAP,
            name: 'OSM Custom'
        },
        'OSM Bright': {
            id: mapStyle.OSM_BRIGHT_MAP,
            name: 'OSM Bright'
        },
        'OSM Planet': {
            id: mapStyle.OSM_PLANET_MAP,
            name: 'OSM Planet'
        },
        '地理院 標準': {
            id: mapStyle.GSI_STD_MAP,
            name: '地理院 標準'
        },
        '地理院 淡色': {
            id: mapStyle.GSI_PALE_MAP,
            name: '地理院 淡色'
        },
        '地理院 白地図': {
            id: mapStyle.GSI_BLANK_MAP,
            name: '地理院 白地図'
        },
        'OpenTopoMap': {
            id: mapStyle.OTM_MAP,
            name: 'OpenTopoMap'
        },
        'TransportMap': {
            id: mapStyle.TRANSPORT_MAP,
            name: 'TransportMap'
        },
    },

    // オーバーレイレイヤー（ラスタータイル）
    overlay: {
        tile_gsi_photo: {
            name: '地理院 写真'
        },
        tile_gsi_relief: {
            name: '地理院 標高図'
        },
        tile_esriimagery: {
            name: 'EsriWorldImagery'
        },
        tile_railwaymap: {
            name: 'OpenRailwayMap'
        },
        tile_openseamap: {
            name: 'OpenSeaMap'
        },
    },

    // GeoJSONレイヤー（ベクターデータ）
    geojson: {
        geojson_cruise: {
            name: '観光周遊船'
        },
        geojson_port: {
            name: '港湾情報'
        },
        geojson_sea_route: {
            name: '日本 国内航路'
        },
        geojson_international_sea_route: {
            name: '国際航路'
        },
        geojson_overseas_sea_route: {
            name: '海外の国内航路'
        },
        geojson_airport: {
            name: '空港・航空路線'
        },
        // 期間限定航路（geojson_limited_sea_route）は運航中の航路がないため出していない。
        // 再開したら name: '期間限定航路' で戻す（描画の定義は routeLayers.ts などに残してある）
    }
};
