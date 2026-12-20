/**
 * 航路のレイヤーを表示してから、共有URLと同じ手順で航路を開く
 * （検索欄の航路候補・港ドロワーの発着航路で使う。非表示レイヤーはソースごと外れていて航路が見つからないため）
 */
export interface OpenRouteWithLayerDeps {
    /** 表示済みならすぐ終わる */
    enableLayer(sourceId: string): Promise<unknown>;
    openRoute(routeId: string, sourceId: string): Promise<boolean>;
}

export function createOpenRouteWithLayer(deps: OpenRouteWithLayerDeps) {
    return async function openRouteWithLayer(routeId: string, sourceId: string): Promise<boolean> {
        await deps.enableLayer(sourceId);
        return deps.openRoute(routeId, sourceId);
    };
}
