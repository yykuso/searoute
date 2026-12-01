/**
 * 航路のレイヤーが非表示なら有効にしてから、共有URLと同じ手順で航路を開く
 * （検索欄の航路候補・港ドロワーの発着航路で使う。非表示レイヤーはソースごと外れていて航路が見つからないため）
 */
export interface OpenRouteWithLayerDeps {
    isLayerActive(sourceId: string): boolean;
    enableLayer(sourceId: string): Promise<unknown>;
    /** レイヤー切り替え UI などへの通知 */
    onLayerEnabled(sourceId: string): void;
    openRoute(routeId: string, sourceId: string): Promise<boolean>;
}

export function createOpenRouteWithLayer(deps: OpenRouteWithLayerDeps) {
    return async function openRouteWithLayer(routeId: string, sourceId: string): Promise<boolean> {
        if (!deps.isLayerActive(sourceId)) {
            await deps.enableLayer(sourceId);
        }
        deps.onLayerEnabled(sourceId);
        return deps.openRoute(routeId, sourceId);
    };
}
