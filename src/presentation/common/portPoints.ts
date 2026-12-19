/**
 * 航路詳細ページ・港ページの地図に描く港（丸と名前）。見た目は大きな地図の港にそろえる
 * 丸は必ず全部出す。名前は重ならない位置へずらし、入りきらなければ隠す（拡大すると出る）
 */
import type { FilterSpecification, LayerSpecification, Map as MapLibreMap, PaddingOptions } from 'maplibre-gl';
import { HERE_COLOR, PORT_FILL_COLOR, PORT_STROKE_COLOR } from './portPointColors';

export interface PortPoint {
    name: string;
    lon: number;
    lat: number;
    /** 港ページの地名の乗り場（紺で目立たせる） */
    here?: boolean;
}

/** 地図の幅がこれより狭いと、著作権表示が 2 行になる */
const NARROW_MAP_WIDTH = 480;

/** 最初の表示範囲の余白。上は名前、右は操作ボタン、下は開いた著作権表示と名前の分を空ける */
export function portMapPadding(mapWidth: number): PaddingOptions {
    return { top: 32, bottom: mapWidth < NARROW_MAP_WIDTH ? 88 : 60, left: 48, right: 60 };
}

/**
 * 太字の文字データは配信元に無い（404 になる）ので Medium を読む。Map の transformRequest に渡す
 * 漢字・かなはブラウザのフォントで描かれ、レイヤーの指定どおり太字になる
 */
export function transformPortMapRequest(url: string): { url: string } {
    return { url: url.replace(/\/Noto(?: |%20)Sans(?: |%20)Bold\//, '/Noto%20Sans%20Medium/') };
}

const SOURCE_ID = 'page-ports';
const COLLISION_IMAGE = 'page-port-space';
/** 同じ名前の乗り場がこの距離（km）以内に並ぶときは、名前を 1 つにまとめる */
const SAME_NAME_DISTANCE_KM = 5;
const KM_PER_DEGREE = 111;

function distanceKm(a: PortPoint, b: PortPoint): number {
    const x = (a.lon - b.lon) * Math.cos((a.lat * Math.PI) / 180);
    return Math.hypot(x, a.lat - b.lat) * KM_PER_DEGREE;
}

/** 各港に出す名前。近くに同じ名前の港が並ぶときは 1 つだけ残し、ほかは空にする（地名の乗り場を優先） */
export function portPointLabels(ports: PortPoint[]): string[] {
    const labels = ports.map(() => '');
    const labelled: PortPoint[] = [];
    const order = ports.map((_, index) => index).sort((a, b) => Number(ports[b].here ?? false) - Number(ports[a].here ?? false));
    for (const index of order) {
        const port = ports[index];
        if (labelled.some((other) => other.name === port.name && distanceKm(other, port) <= SAME_NAME_DISTANCE_KM)) continue;
        labelled.push(port);
        labels[index] = port.name;
    }
    return labels;
}

function buildPortPointLayers(): LayerSpecification[] {
    const isHere = ['get', 'here'];
    const circle = (id: string, here: boolean): LayerSpecification => ({
        id,
        type: 'circle',
        source: SOURCE_ID,
        filter: ['==', isHere, here] as unknown as FilterSpecification,
        paint: {
            'circle-radius': here ? 6.5 : 4.5,
            'circle-color': here ? HERE_COLOR : PORT_FILL_COLOR,
            'circle-stroke-color': here ? PORT_FILL_COLOR : PORT_STROKE_COLOR,
            'circle-stroke-width': 2,
        },
    });
    return [
        circle(`${SOURCE_ID}-dest`, false),
        circle(`${SOURCE_ID}-here`, true),
        {
            id: `${SOURCE_ID}-label`,
            type: 'symbol',
            source: SOURCE_ID,
            layout: {
                'text-field': ['get', 'label'],
                'text-font': ['case', isHere, ['literal', ['Noto Sans Bold']], ['literal', ['Noto Sans Regular']]] as never,
                'text-size': ['case', isHere, 14, 12] as never,
                'symbol-sort-key': ['case', isHere, 0, 1] as never,
                'text-variable-anchor': ['top', 'bottom', 'right', 'left'],
                'text-radial-offset': 0.75,
                'text-justify': 'auto',
                'text-padding': 1,
            },
            paint: {
                'text-color': ['case', isHere, HERE_COLOR, '#111111'] as never,
                'text-halo-color': 'rgba(255,255,255,0.9)',
                'text-halo-width': 2,
            },
        },
        // 名前がほかの港の丸に重ならないよう、丸の場所を透明な画像で先に取っておく（上のレイヤーほど先に配置される）
        {
            id: `${SOURCE_ID}-space`,
            type: 'symbol',
            source: SOURCE_ID,
            layout: { 'icon-image': COLLISION_IMAGE, 'icon-allow-overlap': true, 'icon-padding': 0 },
        },
    ];
}

/** 地図の load 後に、港の丸と名前を一番上に追加する */
export function addPortPoints(map: MapLibreMap, ports: PortPoint[]): void {
    const labels = portPointLabels(ports);
    map.addSource(SOURCE_ID, {
        type: 'geojson',
        data: {
            type: 'FeatureCollection',
            features: ports.map((port, index) => ({
                type: 'Feature',
                properties: { label: labels[index], here: Boolean(port.here) },
                geometry: { type: 'Point', coordinates: [port.lon, port.lat] },
            })),
        },
    });
    const size = 10;
    map.addImage(COLLISION_IMAGE, { width: size, height: size, data: new Uint8Array(size * size * 4) });
    for (const layer of buildPortPointLayers()) map.addLayer(layer);
}
