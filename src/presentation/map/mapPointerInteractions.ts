/**
 * 地図上の右クリック（PC）・長押し（タッチ）
 *
 * iOS Safari の制約:
 * - TouchEvent はイベントプールで再利用されるため、コールバック内で
 *   e.touches[0] を参照できない → touchstart 時点で座標を退避する
 * - 長押しすると iOS が touchcancel を発火してコールアウトを表示しようとする
 *   → CSS で `-webkit-touch-callout: none` を #map に付与して抑制する
 * - map の load 以降に登録すると読み込み直後のタップに間に合わない
 *   → 地図生成直後に即時登録する
 */
export const LONG_PRESS_MS = 700;
export const DRAG_THRESHOLD_PX = 10;

export function isMapControlTarget(target: unknown): boolean {
    return Boolean((target as Element | null)?.closest?.('.maplibregl-ctrl'));
}

export interface ScreenPoint {
    x: number;
    y: number;
}

export interface MapPointerHandlers {
    /**
     * 右クリック位置
     * @param viewport ビューポート基準（メニューの配置用）
     * @param map 地図コンテナ左上基準（unproject 用）
     */
    onContextMenu(viewport: ScreenPoint, map: ScreenPoint): void;
    /** 長押し位置（地図コンテナ左上基準。unproject 用） */
    onLongPress(map: ScreenPoint): void;
}

export function bindMapPointerInteractions(
    mapElement: HTMLElement,
    handlers: MapPointerHandlers,
    { windowRef = window }: { windowRef?: Pick<Window, 'matchMedia'> } = {},
): () => void {
    const isCoarsePointer = () => windowRef.matchMedia('(pointer: coarse)').matches;

    // #map はヘッダー＋safe-area 分下にずれているため、client 座標をコンテナ基準へ変換する
    const toMapPoint = (clientX: number, clientY: number): ScreenPoint => {
        const rect = mapElement.getBoundingClientRect();
        return { x: clientX - rect.left, y: clientY - rect.top };
    };

    // PC: 右クリックでコンテキストメニュー
    const handleContextMenu = (event: MouseEvent) => {
        if (isCoarsePointer()) return;
        if (isMapControlTarget(event.target)) return;
        event.preventDefault();
        handlers.onContextMenu(
            { x: event.clientX, y: event.clientY },
            toMapPoint(event.clientX, event.clientY),
        );
    };

    // モバイル: 長押し（700ms）で座標ドロワーを表示
    let touchTimeout: ReturnType<typeof setTimeout> | undefined;
    let isDragging = false;
    let touchStartX = 0;
    let touchStartY = 0;

    const handleTouchStart = (event: TouchEvent) => {
        if (!isCoarsePointer()) return;
        if (event.touches.length !== 1) return;
        if (isMapControlTarget(event.target)) return;
        isDragging = false;
        touchStartX = event.touches[0].clientX;
        touchStartY = event.touches[0].clientY;
        touchTimeout = setTimeout(() => {
            if (!isDragging) {
                handlers.onLongPress(toMapPoint(touchStartX, touchStartY));
            }
        }, LONG_PRESS_MS);
    };

    const handleTouchMove = (event: TouchEvent) => {
        if (isDragging) return;
        const dx = event.touches[0].clientX - touchStartX;
        const dy = event.touches[0].clientY - touchStartY;
        if (Math.sqrt(dx * dx + dy * dy) > DRAG_THRESHOLD_PX) {
            isDragging = true;
            clearTimeout(touchTimeout);
        }
    };

    const cancelLongPress = () => clearTimeout(touchTimeout);

    mapElement.addEventListener('contextmenu', handleContextMenu);
    mapElement.addEventListener('touchstart', handleTouchStart, { passive: true });
    mapElement.addEventListener('touchmove', handleTouchMove, { passive: true });
    mapElement.addEventListener('touchend', cancelLongPress, { passive: true });
    mapElement.addEventListener('touchcancel', cancelLongPress, { passive: true });

    return () => {
        cancelLongPress();
        mapElement.removeEventListener('contextmenu', handleContextMenu);
        mapElement.removeEventListener('touchstart', handleTouchStart);
        mapElement.removeEventListener('touchmove', handleTouchMove);
        mapElement.removeEventListener('touchend', cancelLongPress);
        mapElement.removeEventListener('touchcancel', cancelLongPress);
    };
}
