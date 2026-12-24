import type { Map as MapLibreMap } from 'maplibre-gl';

// setMap() 前は null。既存コードと同様に初期化後のみ参照する前提で非 null 型として公開する
export let map: MapLibreMap = null as unknown as MapLibreMap;

export function setMap(mapInstance: MapLibreMap | null): void {
    map = mapInstance as MapLibreMap;
}

/** 背景地図の切り替え中（スタイルの読み込み中）は、レイヤーを追加・削除できないので待つ */
export async function waitForStyle(): Promise<void> {
    while (!map.getStyle()) {
        await new Promise<void>((resolve) => { map.once('style.load', () => resolve()); });
    }
}
