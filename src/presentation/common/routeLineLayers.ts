/**
 * 航路詳細ページ・港ページの地図に描く航路の線（MapLibre のレイヤー定義）
 * 大きな地図と同じく、季節運航は点線、運休中は間隔の広い点線にする
 */
import type { FilterSpecification, LineLayerSpecification } from 'maplibre-gl';

export const ROUTE_LINE_COLOR = '#1f4e79';

/** note ごとの破線の間隔（線幅に対する比。大きな地図 pmtilesLayerAdapter と同じ） */
export const ROUTE_NOTE_DASH = {
    season: [1, 2],
    suspend: [1, 4],
} as const satisfies Record<string, readonly number[]>;

export interface RouteLineLayerOptions {
    /** 通常運航のレイヤー ID。季節運航・運休中は `${id}-season`・`${id}-suspend` */
    id: string;
    source: string;
    sourceLayer: string;
    /** 描く航路を選ぶ条件 */
    filter: FilterSpecification;
    width: number;
}

export function buildRouteLineLayers(options: RouteLineLayerOptions): LineLayerSpecification[] {
    const { id, source, sourceLayer, filter, width } = options;
    const base = {
        type: 'line' as const,
        source,
        'source-layer': sourceLayer,
        layout: { 'line-join': 'round' as const, 'line-cap': 'round' as const },
    };
    const color = ['coalesce', ['get', 'color'], ROUTE_LINE_COLOR] as unknown as string;
    const notes = Object.keys(ROUTE_NOTE_DASH) as Array<keyof typeof ROUTE_NOTE_DASH>;
    return [
        {
            ...base,
            id,
            filter: ['all', filter, ['!', ['in', ['coalesce', ['get', 'note'], ''], ['literal', notes]]]] as FilterSpecification,
            paint: { 'line-color': color, 'line-width': width },
        },
        ...notes.map((note): LineLayerSpecification => ({
            ...base,
            id: `${id}-${note}`,
            filter: ['all', filter, ['==', ['get', 'note'], note]] as FilterSpecification,
            paint: { 'line-color': color, 'line-width': width, 'line-dasharray': [...ROUTE_NOTE_DASH[note]] },
        })),
    ];
}

/** 一覧の左の帯（地図の線と同じ色。季節運航は破線、運休中は点線） */
export function routeBarStyle(record: { color?: string; note?: string }): { borderLeftColor: string; borderLeftStyle: 'solid' | 'dashed' | 'dotted' } {
    const color = record.color && /^#[0-9a-fA-F]{3,8}$/.test(record.color) ? record.color : ROUTE_LINE_COLOR;
    const style = record.note === 'season' ? 'dashed' : record.note === 'suspend' ? 'dotted' : 'solid';
    return { borderLeftColor: color, borderLeftStyle: style };
}
