/**
 * 空港・航空路線データ（air-routes-data）の配信元。どのサイトからも読める（CORS が *）
 * 公開前のデータを試すときは .env.local の VITE_AIR_ROUTE_DATA_BASE_URL で差し替える
 */
export const AIR_ROUTE_DATA_BASE_URL: string = import.meta.env.VITE_AIR_ROUTE_DATA_BASE_URL || 'https://air-routes.searoute.info';

/** 地図に出す出典 */
export const AIR_ROUTE_ATTRIBUTION = "航空路線: <a href='https://github.com/yykuso/air-routes-data' target='_blank' rel='noopener noreferrer'>air-routes-data</a>（<a href='https://creativecommons.org/licenses/by-sa/4.0/deed.ja' target='_blank' rel='noopener noreferrer'>CC BY-SA 4.0</a>）、Wikipedia";
