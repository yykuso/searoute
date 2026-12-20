import { ROUTE_LINE_COLOR } from '../../config/mapColors';

/** 一覧の左の帯（地図の線と同じ色。季節運航は破線、運休中は点線） */
export function routeBarStyle(record: { color?: string; note?: string }): { borderLeftColor: string; borderLeftStyle: 'solid' | 'dashed' | 'dotted' } {
    const color = record.color && /^#[0-9a-fA-F]{3,8}$/.test(record.color) ? record.color : ROUTE_LINE_COLOR;
    const style = record.note === 'season' ? 'dashed' : record.note === 'suspend' ? 'dotted' : 'solid';
    return { borderLeftColor: color, borderLeftStyle: style };
}
