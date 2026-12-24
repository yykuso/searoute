/**
 * 表示切り替えパネルの絵のボタン（表示名と絵）
 * - 絵はすべて自作。配信元の利用条件があるため、地図のスクリーンショットは使わない
 * - 50px で見分けられるよう、大きな形を少なく重ねる。光は左上から当て、右と下を暗くする
 * - ここに無いレイヤーは、レイヤー設定の名前と共通の絵で末尾に並ぶ
 */
import type { ReactNode } from 'react';

export interface LayerTile {
    label?: string;
    art: ReactNode;
}

const NAVY = '#1f4e79';
const RED = '#e2533f';
const WHITE = '#ffffff';
const SHADE = '#d5e2ec';

const fill = (color: string) => <rect width="60" height="60" fill={color} />;

// --- 航路・港：海の風景 ---

/** 空と水平線（奥） */
const horizon = (sky: string, hill: string) => (
    <>
        {fill(sky)}
        <path d="M-2 36C4 24 14 20 22 27S38 24 46 19S60 24 62 28V40H-2Z" fill={hill} />
        <rect y="35" width="60" height="25" fill="#6dbce6" />
    </>
);

// 国の形。主な岬・湾のおおよその位置から起こした略図（地図データは使っていない）
const JAPAN = 'M11.8 45.4L13.2 43.7L16.7 40.1L21.2 39.8L24 38.9L25.4 39.9L26.3 38.2L28.3 35.7L28.3 33.7L30.1 32.7L29.1 35.1L30 35.5L32.7 33.9L34.8 31.2L37.1 27.9L37.7 25L36.8 24.1L37.7 22.5L38.5 19.7L39.8 20.9L40.3 18.5L41.9 18.9L41.7 21.7L43.5 25.2L42.3 30L40.5 30.4L40.5 34.8L39.4 37.1L40.2 39.1L38.7 41.2L37.3 42.1L37.3 39.6L35.4 40.8L34.4 43.1L34.1 41.4L32.6 43.1L29.1 43.1L28.6 41.7L28.9 44.3L26.9 45.6L25.6 47.2L23.7 44.9L24.6 43L20.5 43.5L16.2 44.2L14.3 45.4Z M38 19L38 17.3L37.1 15.4L38.8 13.5L38.7 12.1L41.5 12.6L42.3 9.9L42.4 4.8L43.2 4.4L47.4 8.5L50 9.8L52.9 8.6L52.5 11.5L54.2 12.1L50.2 13.4L47.4 15.4L47 17.1L42.3 14.7L40.4 15.8L38.8 15.1L38.7 16.2L41 17.6Z M15.2 47.4L16.9 45.7L17.7 44.9L20.7 44L22.4 44.6L22.7 45.9L21.1 47.9L19.3 47L17.7 49.7L16.2 48.5Z M11.8 45.8L14 46.5L13.8 47.9L14.8 48.1L14.2 50.4L13.3 52.7L12.6 54.7L11.3 55.9L10.9 54.1L9.8 55L9.8 52.4L10.8 50.2L8.6 50.2L7.9 47.8L10.3 46.5Z';
const SOUTH_KOREA = 'M19.1 16.9L23.1 15.2L25.7 12.4L31.6 12.2L34 9.8L37.9 16.5L40.9 22.2L42 30.8L41.2 35.3L38.9 38.6L35.6 41.1L31.3 41.7L27.7 43.9L23.1 45.2L19.4 44.3L21.1 36.6L22.7 31.2L19.3 25.1L23.4 23L22.4 19.3Z';
const NORTH_OF_KOREA = 'M19.1 16.9L11.9 17.3L10.5 14L13.2 9.1L12.5 1.7L5.2 -3.2L5.2 -9.8L44.9 -9.8L38.2 -6.5L29 0.1L28.4 4.2L34 9.8L31.6 12.2L25.7 12.4L23.1 15.2Z';

/** アジアとオーストラリア（中心 30,30・半径 23 の地球儀） */
const GLOBE_LAND = 'M10 22.4L11.3 23.4L12.4 24.4L13 27.2L13.3 31.5L14.5 29.4L17.1 27.1L18.7 27L19.3 29.6L20.1 32.1L21.8 35.5L22.2 32.8L24.2 31.8L23.3 28.9L24.8 28.2L27.4 27.5L28.9 25.2L28.7 22.9L28.1 21.4L29.4 21L30.7 22.9L31.6 22.5L31.2 21L33.2 19.5L34.1 17.3L33.3 16L33.7 14.4L36.1 14.1L37.7 16.1L37.7 14.4L38.2 12L36.5 10.6L31.9 10.9L28.3 10L24.2 10.3L18.9 11.9Z M32 24L32.7 23.2L33.9 22.4L34.9 20.8L34.8 19L36 19.6L35.3 21.5L35.2 22.7L33.6 23.2L32.4 24.4Z M26.3 44.4L29.2 43.2L32.4 41.1L34.6 41.7L36.4 42.6L37 40.5L38.1 43.1L40 44.9L38.1 48.1L36.2 48.5L34.6 47.7L32 47.3L27.4 48.1Z M24 36.1L27.2 34.3L27.6 36.3L26.4 38.2L24.4 37.7Z M18.9 33.9L22.1 37.1L22.6 38.6L21 37.3Z M32.8 37.1L36.7 37.6L39.9 39.8L36.6 39.8L35.1 38.8Z M28.5 29.6L29.2 30L30.8 33.6L29.2 33.2Z';

/** 24×24 の枠に描いた上向きの飛行機 */
const PLANE = 'M12 3.2C12.9 3.2 13.4 4.4 13.4 5.8V9.4L20.4 13.8V15.8L13.4 13.6V17.4L15.6 19.1V20.6L12 19.6L8.4 20.6V19.1L10.6 17.4V13.6L3.6 15.8V13.8L10.6 9.4V5.8C10.6 4.4 11.1 3.2 12 3.2Z';

/** 影を付けた陸地 */
const landmass = (d: string, color: string, shade: string) => (
    <>
        <path d={d} fill={shade} stroke={shade} strokeWidth="1.6" strokeLinejoin="round" transform="translate(1.4 1.8)" />
        <path d={d} fill={color} stroke={color} strokeWidth="1.6" strokeLinejoin="round" />
    </>
);

/** 点線の航路と、その両端の港 */
const voyage = (d: string, ...ports: [number, number][]) => (
    <>
        <path d={d} fill="none" stroke={WHITE} strokeWidth="3" strokeDasharray="4.4 2.8" />
        {ports.map(([cx, cy]) => (
            <g key={cx}><circle cx={cx} cy={cy} r="4.2" fill={WHITE} /><circle cx={cx} cy={cy} r="2.3" fill={RED} /></g>
        ))}
    </>
);

/** 手前の波 */
const waves = (
    <>
        <path d="M-2 47C4 42 10 42 16 46S28 50 34 46S46 42 52 46S60 48 62 47V62H-2Z" fill="#3a9ad4" />
        <path d="M-2 55C5 51 11 51 18 54S32 57 39 54S53 51 62 55V62H-2Z" fill="#2580b9" />
    </>
);

// --- 地図の種類：同じ海岸を、それぞれの地図の色合いで描き分ける ---

const COAST = 'M25 -2C22 9 35 14 31 26C28 36 13 37 11 49C10 55 13 59 13 62H62V-2Z';
const ISLET = 'M3 17C4 11 12 10 14 15S11 25 7 24S2 21 3 17Z';

interface BaseMapColors {
    sea: string;
    shallow: string;
    land: string;
    green?: string;
    road?: string;
    casing?: string;
    minor?: string;
    outline?: string;
}

const baseMap = ({ sea, shallow, land, green, road, casing = WHITE, minor, outline }: BaseMapColors, extra?: ReactNode) => (
    <>
        {fill(sea)}
        <path d={`${COAST} ${ISLET}`} fill={shallow} stroke={shallow} strokeWidth="7" strokeLinejoin="round" />
        <path d={`${COAST} ${ISLET}`} fill={land} stroke={outline} strokeWidth="1.6" />
        {green ? <path d="M41 -2C40 8 47 17 62 15V-2Z M62 47C52 45 44 52 45 62H62Z" fill={green} /> : null}
        {minor ? <path d="M41 33L62 41" fill="none" stroke={minor} strokeWidth="3" /> : null}
        {road ? (
            <g fill="none">
                <path d="M62 22C47 24 43 34 36 42S26 54 25 62" stroke={casing} strokeWidth="7.5" />
                <path d="M62 22C47 24 43 34 36 42S26 54 25 62" stroke={road} strokeWidth="4.5" />
            </g>
        ) : null}
        {extra}
    </>
);

const stop = (cx: number, cy: number, color: string) => <circle cx={cx} cy={cy} r="4" fill={WHITE} stroke={color} strokeWidth="2.6" />;

const LAYER_TILES: Record<string, LayerTile> = {
    // --- 航路・港 ---
    geojson_sea_route: {
        label: '国内航路',
        art: (
            <>
                {fill('#4aa5dc')}
                {landmass(JAPAN, '#f6f1dc', '#2c7fb5')}
                {voyage('M39 41C53 37 55 25 47 15', [39, 41], [47, 15])}
            </>
        ),
    },
    geojson_international_sea_route: {
        label: '国際航路',
        // 日本から海外へ向かう航路と地球
        art: (
            <>
                {fill('#173f66')}
                <g transform="translate(-4.8 -4.8) scale(1.16)">
                <circle cx="30" cy="30" r="26.5" fill="#2c6b9e" />
                <circle cx="30" cy="30" r="23" fill="#4aa5dc" />
                <path d={GLOBE_LAND} fill="#a9d9a4" stroke="#a9d9a4" strokeWidth=".8" strokeLinejoin="round" />
                <path d="M45 12.6A23 23 0 1 1 12.6 45A25 25 0 0 0 45 12.6Z" fill="#0f3554" opacity=".22" />
                {voyage('M34.9 22.7C40.9 34.7 34.1 47.9 22.1 35.9', [34.9, 22.7], [22.1, 35.9])}
                </g>
            </>
        ),
    },
    geojson_KR_sea_route: {
        label: '韓国の航路',
        art: (
            <>
                {fill('#4aa5dc')}
                <path d={NORTH_OF_KOREA} fill="#8cc5e6" stroke="#8cc5e6" strokeWidth="1.6" strokeLinejoin="round" />
                {landmass(SOUTH_KOREA, '#f6f1dc', '#2c7fb5')}
                {/* 済州島 */}
                <ellipse cx="20.5" cy="52.5" rx="6" ry="3" fill="#f6f1dc" />
                {voyage('M38.5 39C44 47 37 53 25 52', [38.5, 39], [25, 52])}
            </>
        ),
    },
    geojson_limited_sea_route: {
        label: '期間限定',
        // 海と太陽のカレンダー
        art: (
            <>
                {fill('#ffd892')}
                <path d="M17 16H53V49A5 5 0 0 1 48 54H17Z" fill="#eeb65c" />
                <rect x="10" y="11" width="39" height="39" rx="5" fill={WHITE} />
                <circle cx="29.5" cy="35" r="7.5" fill="#f9b233" />
                <path d="M10 39C15 35 20 35 25 38S36 42 41 38S47 37 49 38V45A5 5 0 0 1 44 50H15A5 5 0 0 1 10 45Z" fill="#3a9ad4" />
                <path d="M15 11H44A5 5 0 0 1 49 16V23H10V16A5 5 0 0 1 15 11Z" fill={RED} />
                <path d="M19 7V16M40 7V16" stroke="#7a2f25" strokeWidth="4" strokeLinecap="round" />
            </>
        ),
    },
    geojson_port: {
        label: '港',
        // 防波堤の灯台
        art: (
            <>
                {horizon('#d9eefa', '#9ccba4')}
                <path d="M31 14L-2 4V24Z" fill="#fff6cf" />
                <path d="M26 45L28.5 20H39.5L42 45Z" fill={WHITE} />
                <path d="M35.5 20H39.5L42 45H35.5Z" fill={SHADE} />
                <path d="M27.8 27H40.2L40.9 34H27.1Z" fill={RED} />
                <path d="M35.5 27H40.2L40.9 34H35.5Z" fill="#bf3f2e" />
                <rect x="30" y="11" width="8" height="8" fill="#ffd257" />
                <path d="M27 11.5L34 4L41 11.5Z" fill={RED} />
                <rect x="26" y="18" width="16" height="3.6" rx="1" fill={NAVY} />
                <path d="M15 44H62V54H11Z" fill="#8fa0ae" />
                <path d="M15 44H62V47.5H13.8Z" fill="#c3ced7" />
                {waves}
            </>
        ),
    },
    geojson_cruise: {
        label: '観光周遊船',
        // 夕暮れの遊覧船
        art: (
            <>
                {horizon('#ffe1b5', '#e7a877')}
                <circle cx="46" cy="14" r="6.5" fill="#fff4d4" />
                <path d="M17 24V38M30 24V38M43 24V38" stroke="#8a5a3c" strokeWidth="2.4" />
                <circle cx="23.5" cy="32" r="3.2" fill={NAVY} /><circle cx="36.5" cy="32" r="3.2" fill={NAVY} />
                <path d="M9 18H51L47 26H13Z" fill={WHITE} />
                <path d="M9 18H17L18.5 26H13Z M25 18H33.5L33 26H26Z M42 18H51L47 26H40Z" fill={RED} />
                <path d="M5 36H55C54 45 49 50 43 50H18C11 50 6 45 5 36Z" fill={WHITE} />
                <path d="M6 40.5H54C52 46 48 50 43 50H18C12 50 8 46 6 40.5Z" fill={RED} />
                {waves}
            </>
        ),
    },
    geojson_airport: {
        label: '空港・航空路線',
        // 雲の上を飛ぶ旅客機と、弧の路線
        art: (
            <>
                {fill('#bfe0f7')}
                <circle cx="13" cy="13" r="6" fill="#fff4d4" />
                <path d="M-2 47C10 20 34 8 62 12" fill="none" stroke="#7c3aed" strokeWidth="2.6" strokeDasharray="4.4 2.8" />
                <g transform="translate(31 27) rotate(58) scale(1.75) translate(-12 -12)">
                    <path d={PLANE} fill="#8fa9c0" transform="translate(1 1.2)" />
                    <path d={PLANE} fill={WHITE} />
                </g>
                <path d="M-2 62V50A8 8 0 0 1 11 46A10 10 0 0 1 29 48A8 8 0 0 1 43 50A9 9 0 0 1 62 52V62Z" fill={WHITE} />
                <path d="M-2 62V57A9 9 0 0 1 15 55A10 10 0 0 1 36 57A9 9 0 0 1 62 58V62Z" fill={SHADE} />
            </>
        ),
    },

    // --- 地図の種類 ---
    'OSM Custom': {
        label: 'オリジナル',
        art: baseMap({ sea: '#bfd9f2', shallow: '#d5e7f7', land: '#f3efe6', green: '#d3e2be', road: '#fbbf24' }, (
            <>
                <path d="M30 25C20 25 19 38 -2 41" fill="none" stroke={WHITE} strokeWidth="6" />
                <path d="M30 25C20 25 19 38 -2 41" fill="none" stroke={NAVY} strokeWidth="3.4" />
                {stop(30, 25, '#475569')}
            </>
        )),
    },
    'OSM Bright': {
        label: 'OSM Bright',
        art: baseMap({ sea: '#9cc6ea', shallow: '#b5d5f0', land: '#faf5ea', green: '#c3e0a0', road: '#fd9a5c', casing: '#e27a3c', minor: '#ffe08a' }),
    },
    'OSM Planet': {
        label: 'OSM 標準',
        art: baseMap({ sea: '#a5d2de', shallow: '#b9dde6', land: '#f2eee6', green: '#aed69a', road: '#ee92a4', casing: '#cf6079', minor: WHITE }),
    },
    '地理院 標準': {
        label: '地理院 標準',
        art: baseMap({ sea: '#bccbff', shallow: '#cfdaff', land: WHITE, green: '#dcefc4', road: '#ffb13d', casing: '#c7791a', minor: '#b7bcc6', outline: '#3f59c9' }),
    },
    '地理院 淡色': {
        label: '地理院 淡色',
        art: baseMap({ sea: '#dfe7f8', shallow: '#e9effb', land: WHITE, green: '#eef3ea', road: '#ffe9b8', casing: '#d6d6d6', minor: '#dcdfe4', outline: '#b3c0e2' }),
    },
    '地理院 白地図': {
        label: '白地図',
        art: baseMap({ sea: '#e4e7eb', shallow: '#e4e7eb', land: WHITE, outline: '#8a94a3' }),
    },
    OpenTopoMap: {
        label: '地形図',
        // 等高線のある山
        art: baseMap({ sea: '#8fcfe2', shallow: '#a9dcea', land: '#e3dca4', green: '#b9cf85' }, (
            <>
                <path d="M62 8C46 6 35 18 36 31S48 52 62 50Z" fill="#cbb873" />
                <path d="M62 16C51 15 43 22 44 31S53 44 62 43Z" fill="#b08f52" />
                <path d="M62 23C55 23 51 26 51 31S57 37 62 36Z" fill="#8d6738" />
                <path d="M62 8C46 6 35 18 36 31S48 52 62 50M62 16C51 15 43 22 44 31S53 44 62 43M62 23C55 23 51 26 51 31S57 37 62 36" fill="none" stroke="#7a5526" strokeWidth="1.2" />
            </>
        )),
    },
    TransportMap: {
        label: '交通',
        // 路線図
        art: baseMap({ sea: '#d3e8f5', shallow: '#e0f0f9', land: '#f6f6f3', green: '#e5efdc' }, (
            <g fill="none" strokeWidth="5" strokeLinejoin="round">
                <path d="M43 -2V22L20 45V62" stroke={WHITE} strokeWidth="8" />
                <path d="M43 -2V22L20 45V62" stroke="#e03131" />
                <path d="M62 34H31" stroke={WHITE} strokeWidth="8" />
                <path d="M62 34H31" stroke="#2563eb" />
                {stop(43, 9, '#334155')}{stop(31, 34, '#334155')}{stop(51, 34, '#334155')}
            </g>
        )),
    },

    // --- 重ねて表示 ---
    tile_gsi_photo: {
        label: '航空写真\n地理院',
        // 上空から見た田畑と家並み
        art: (
            <>
                {fill('#5f8a4a')}
                <path d="M-2 -2H24L17 22L-2 17Z" fill="#8bab58" />
                <path d="M-2 17L17 22L10 46L-2 43Z" fill="#b29a5d" />
                <path d="M-2 43L10 46L6 62H-2Z" fill="#6f9a4e" />
                <path d="M31 -2H62V10L27 12Z" fill="#416d3c" />
                <path d="M27 -2L9 62" stroke="#cfcabd" strokeWidth="5.5" />
                <path d="M20 23L62 35" stroke="#cfcabd" strokeWidth="4" />
                <path d="M32 15l10 3l-2.6 8l-10 -3Z M47 19l10 3l-2.6 8l-10 -3Z M25 34l11 3.200l-3 9.500l-11 -3.200Z M42 39l11 3.200l-3 9.500l-11 -3.200Z" fill="#2c4a2b" transform="translate(1.8 2)" />
                <path d="M32 15l10 3l-2.6 8l-10 -3Z M42 39l11 3.200l-3 9.500l-11 -3.200Z" fill="#c9654a" />
                <path d="M47 19l10 3l-2.6 8l-10 -3Z M25 34l11 3.200l-3 9.500l-11 -3.200Z" fill="#8fa4b5" />
            </>
        ),
    },
    tile_esriimagery: {
        label: '航空写真\nEsri',
        // 衛星から見た島と雲
        art: (
            <>
                {fill('#0d3c5c')}
                <path d="M14 34C10 20 24 8 37 11S55 28 48 40S18 50 14 34Z" fill="#1f6d86" stroke="#1f6d86" strokeWidth="9" strokeLinejoin="round" />
                <path d="M14 34C10 20 24 8 37 11S55 28 48 40S18 50 14 34Z" fill="#e6d7a6" />
                <path d="M18 33C15 22 26 13 36 15S50 28 45 37S21 45 18 33Z" fill="#4f7f43" />
                <path d="M30 18C42 18 49 28 45 37C40 43 30 43 26 40C36 36 37 27 30 18Z" fill="#355f34" />
                <path d="M-2 50C1 43 10 43 13 47C19 42 28 46 27 52C32 53 32 62 26 62H-2Z" fill={WHITE} />
                <path d="M43 -2C43 4 49 6 53 4C56 7 60 7 62 5V-2Z" fill="#e8f1f6" />
            </>
        ),
    },
    tile_gsi_relief: {
        label: '標高',
        // 高さで塗り分けた山
        art: (
            <>
                {fill('#9ad0e8')}
                <path d="M-2 18C10 4 38 -4 62 8V62H4C-2 50 -8 32 -2 18Z" fill="#6cc08b" />
                <path d="M8 28C14 12 40 6 54 18S58 52 38 56S4 44 8 28Z" fill="#b5d96b" />
                <path d="M16 30C20 18 38 14 48 23S50 46 36 49S13 42 16 30Z" fill="#f8d357" />
                <path d="M23 31C26 23 37 21 42 27S43 41 34 43S21 39 23 31Z" fill="#f2953f" />
                <path d="M29 32C31 28 36 28 38 31S37 37 33 38S28 36 29 32Z" fill="#d6492f" />
            </>
        ),
    },
    tile_railwaymap: {
        label: '鉄道',
        // 正面から見た電車
        art: (
            <>
                {fill('#cfe3c4')}
                <path d="M22 40H38L52 62H8Z" fill="#a8a196" />
                <path d="M16 51H44M11 57.500H49" stroke="#6d6256" strokeWidth="3" />
                <path d="M15 47V15C15 8 22 6 30 6S45 8 45 15V47A4 4 0 0 1 41 51H19A4 4 0 0 1 15 47Z" fill={WHITE} />
                <path d="M38 6.800C42 8 45 10.5 45 15V47A4 4 0 0 1 41 51H38Z" fill={SHADE} />
                <path d="M19 15H41V29H19Z" fill="#274b66" />
                <path d="M19 15H30L23 29H19Z" fill="#4f7c9c" />
                <path d="M15 33H45V40H15Z" fill="#f07d2e" />
                <circle cx="20.5" cy="45" r="2.4" fill="#ffd257" /><circle cx="39.5" cy="45" r="2.4" fill="#ffd257" />
                <rect x="25" y="9" width="10" height="3" rx="1" fill="#f07d2e" />
            </>
        ),
    },
    tile_openseamap: {
        label: '海図記号',
        // 海に浮かぶ灯浮標（ブイ）
        art: (
            <>
                {fill('#e4f1fa')}
                <rect y="33" width="60" height="27" fill="#6dbce6" />
                <path d="M30 4L36 13H24Z" fill={RED} />
                <path d="M30 12V20" stroke="#7a2f25" strokeWidth="3" />
                <path d="M24 19H36L41 39H19Z" fill={RED} />
                <path d="M31 19H36L41 39H33Z" fill="#b93c2b" />
                <path d="M22.5 25H37.500L39 31H21Z" fill={WHITE} />
                <path d="M32 25H37.500L39 31H32.500Z" fill={SHADE} />
                <path d="M11 38H49L45 50H15Z" fill="#b93c2b" />
                <path d="M11 38H49L47.7 42H12.300Z" fill={RED} />
                {waves}
            </>
        ),
    },
};

const TILE_ORDER = Object.keys(LAYER_TILES);
const FALLBACK_TILE: LayerTile = { art: <>{horizon('#d9eefa', '#9ccba4')}{waves}</> };

export function getLayerTile(layerId: string): LayerTile {
    return LAYER_TILES[layerId] ?? FALLBACK_TILE;
}

/** 絵の定義順に並べる。未定義のレイヤーは元の順で末尾に置く */
export function sortLayerIds(layerIds: string[]): string[] {
    const rank = (layerId: string) => {
        const index = TILE_ORDER.indexOf(layerId);
        return index < 0 ? TILE_ORDER.length : index;
    };
    return [...layerIds].sort((a, b) => rank(a) - rank(b));
}
