/**
 * # 付きの URL で開いた見出しに合わせ続ける
 * 国ごとの表は近づくまで描画しない（.overseas-country）ので、飛んだあとに上の表の高さが見積もりから変わり、目的の見出しが画面の外へずれる。
 * 開発サーバーでは、開いた時点でまだ表が無い。どちらも、位置が落ち着くまで描画のたびに合わせ直す
 */
/** 位置がこの時間変わらなければ終わる */
const SETTLED_MS = 1000;
/** 見出しが現れない・落ち着かないときに諦めるまで */
const GIVE_UP_MS = 15_000;
/** 利用者が自分で動かし始めたら、すぐやめる */
const USER_EVENTS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

/** 途中で切れた URL は読めないので、# なしとして扱う */
function readAnchorId(): string {
    try {
        return decodeURIComponent(location.hash.slice(1));
    } catch {
        return '';
    }
}

let stopCurrent: (() => void) | undefined;

function settleOnAnchor(): void {
    stopCurrent?.();
    const id = readAnchorId();
    if (!id) return;

    let stopped = false;
    const stop = () => {
        stopped = true;
        USER_EVENTS.forEach((type) => removeEventListener(type, stop));
    };
    stopCurrent = stop;
    USER_EVENTS.forEach((type) => addEventListener(type, stop, { passive: true }));

    const startedAt = performance.now();
    let settledSince = startedAt;
    let lastTop: number | undefined;
    const step = () => {
        if (stopped) return;
        const now = performance.now();
        const target = document.getElementById(id);
        // 同じ場所にいるときは動かない。ページの終わりで届かないときも同じ
        target?.scrollIntoView();
        const top = target?.getBoundingClientRect().top;
        if (top === undefined || top !== lastTop || document.readyState !== 'complete') settledSince = now;
        lastTop = top;
        if (now - settledSince > SETTLED_MS || now - startedAt > GIVE_UP_MS) stop();
        else requestAnimationFrame(step);
    };
    step();
}

export function bindAnchorScroll(): void {
    settleOnAnchor();
    addEventListener('hashchange', settleOnAnchor);
}
