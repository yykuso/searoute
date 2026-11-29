/**
 * 検索欄の上での指の動きをページへ伝えない
 *
 * iOS Safari はキーボード表示中、見えている範囲（ビジュアルビューポート）が縮んでページ全体を指で動かせる。
 * CSS の overflow: hidden や overscroll-behavior では止められないため、touchmove を止める。
 * 候補リストは、リスト内でスクロールできる間だけ指の動きを通す（端でさらに引っ張ったときは止める）
 */
const LIST_SELECTOR = '.suggestions';

export function bindGeocoderScrollGuard(container: HTMLElement): () => void {
    let lastY = 0;

    const onTouchStart = (event: TouchEvent) => {
        lastY = event.touches[0]?.clientY ?? 0;
    };

    const onTouchMove = (event: TouchEvent) => {
        const y = event.touches[0]?.clientY ?? lastY;
        const deltaY = y - lastY; // 正: 指が下へ（リストは上方向へスクロール）
        lastY = y;

        const list = (event.target as Element | null)?.closest?.(LIST_SELECTOR) as HTMLElement | null;
        if (!list || !canScroll(list, deltaY)) {
            event.preventDefault();
        }
    };

    container.addEventListener('touchstart', onTouchStart, { passive: true });
    container.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => {
        container.removeEventListener('touchstart', onTouchStart);
        container.removeEventListener('touchmove', onTouchMove);
    };
}

function canScroll(list: HTMLElement, deltaY: number): boolean {
    const maxScrollTop = list.scrollHeight - list.clientHeight;
    if (maxScrollTop <= 0) return false;
    if (deltaY > 0) return list.scrollTop > 0;
    if (deltaY < 0) return list.scrollTop < maxScrollTop - 1;
    return true;
}
