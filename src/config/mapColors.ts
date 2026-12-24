/** 航路詳細ページ・港ページの地図に描く港の丸の色（港ページの凡例と地図で共通。大きな地図の白い丸にそろえる） */
export const PORT_FILL_COLOR = '#ffffff';
export const PORT_STROKE_COLOR = '#475569';
/** 港ページの地名の乗り場（紺で塗った丸） */
export const HERE_COLOR = '#1f4e79';
/** 色が登録されていない航路の線（地図の線と一覧の帯で共通） */
export const ROUTE_LINE_COLOR = '#1f4e79';

/** 航空路線の線の色。詳細ドロワーの見出しが凡例を兼ねるので、地図とドロワーで同じ色を使う */
export const AIR_ROUTE_COLORS = { domestic: '#7c3aed', international: '#ea580c' } as const;
