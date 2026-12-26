/**
 * 地図カメラの操作（MapLibre 本体を読み込まずに使えるよう mapFactory から分離）
 */
import type { MapCameraPort } from '../../application/ports';
import { getDrawerCenterOffset } from './drawerSpace';
import { map } from './mapRegistry';

/** 航路が短い渡しだけの国でも、周りの地形が分かる縮尺で止める */
const BOUNDS_MAX_ZOOM = 11;

export const mapCamera: MapCameraPort = {
    flyTo: (options) => { map.flyTo({ ...options, offset: getDrawerCenterOffset() }); },
    fitBounds: ({ bbox, duration }) => {
        // スマホは幅が狭いので、余白を減らして大きく映す
        const padding = map.getContainer().clientWidth < 768 ? 20 : 50;
        map.fitBounds(bbox, { padding, maxZoom: BOUNDS_MAX_ZOOM, duration });
    },
};
