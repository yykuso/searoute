import type { EmbeddedMapOptions } from '../application/ports';
import { afterFirstPaint } from './afterFirstPaint';

/**
 * 静的ページの埋め込み地図を、初回描画後に遅延読み込みして表示する
 * 要素がない・中身が読めないときは何もしない。読み込み失敗・WebGL 非対応などで失敗したら、空の枠を残さず隠す
 */
export function startEmbeddedMap(elementId: string, readOptions: (element: HTMLElement) => EmbeddedMapOptions | null): void {
    afterFirstPaint(() => { void mountEmbeddedMap(document.getElementById(elementId), readOptions); });
}

export async function mountEmbeddedMap(
    element: HTMLElement | null,
    readOptions: (element: HTMLElement) => EmbeddedMapOptions | null,
): Promise<void> {
    const options = element && readOptions(element);
    if (!options) return;
    try {
        const { renderEmbeddedRouteMap } = await import('../adapters/map/embeddedRouteMap');
        await renderEmbeddedRouteMap(element, options);
    } catch (error) {
        element.hidden = true;
        console.warn('埋め込み地図を表示できませんでした', error);
    }
}
