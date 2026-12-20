/**
 * データローディングモジュール
 *
 * 責務:
 * - JSON の非同期読み込み
 * - ネットワーク再試行ロジック
 * - ローディング表示（LoadingPort を注入）の制御
 */
import type { LoadingPort } from '../../application/ports';
import { fetchWithRetry } from '../http/fetchWithRetry';

const noopLoading: LoadingPort = { show: () => {}, hide: () => {} };
let loadingIndicator: LoadingPort = noopLoading;

/** ローディング表示の実装を差し込む（presentation の loadingIndicator を entrypoints で注入） */
export function configureLoadingIndicator(port: LoadingPort | null): void {
    loadingIndicator = port ?? noopLoading;
}

/**
 * ローディング状態を管理するラッパー関数
 * callback 内のエラーが発生しても確実にローディングを非表示にする
 */
async function withLoading<T>(callback: () => Promise<T>): Promise<T> {
    try {
        loadingIndicator.show();
        return await callback();
    } finally {
        loadingIndicator.hide();
    }
}

/**
 * GeoJSONをロードする関数
 */
export async function loadData<T = unknown>(geojsonPath: string): Promise<T> {
    try {
        return await withLoading(async () => {
            const geojsonResponse = await fetchWithRetry(geojsonPath);
            return await geojsonResponse.json() as T;
        });
    } catch (error) {
        console.error("データの読み込みに失敗しました:", error);
        throw error;
    }
}

export { fetchWithRetry };
