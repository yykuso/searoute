/**
 * ヘッダーのメニュー（SiteMenu.tsx の <details class="site-menu">）を閉じる操作
 * - ×ボタン・背景（data-site-menu-close）、パネル内のリンクのクリック
 * - Esc キー（閉じたらメニューボタンへフォーカスを戻す）
 * - 戻る操作でページがキャッシュ（bfcache）から復元されたとき（開いたまま戻ってこないようにする）
 *
 * 地図画面・航路一覧は React がヘッダーを描き直すことがあるので、要素ではなく document にまとめて登録する
 */

/** 閉じる操作の対象（×ボタン・背景）に付ける属性（静的ページのスクリプトに React・アイコンを持ち込まないよう、ここで定義する） */
export const SITE_MENU_CLOSE_ATTRIBUTE = 'data-site-menu-close';

const OPEN_MENU_SELECTOR = 'details.site-menu[open]';
const CLOSING_CLASS = 'is-closing';
/** 閉じる動きの長さ（src/styles/tailwind.css の .site-menu.is-closing と同じ） */
const CLOSE_DURATION_MS = 120;

function closeNow(menu: HTMLDetailsElement): void {
    menu.open = false;
    menu.classList.remove(CLOSING_CLASS);
}

function prefersReducedMotion(): boolean {
    return typeof globalThis.matchMedia === 'function' && globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** <details> の中身は閉じた瞬間に消えるので、動きが終わってから閉じる */
function closeMenus(documentRef: Document, { restoreFocus = false, animate = true } = {}): void {
    documentRef.querySelectorAll<HTMLDetailsElement>(OPEN_MENU_SELECTOR).forEach((menu) => {
        if (restoreFocus) menu.querySelector('summary')?.focus();
        if (!animate || prefersReducedMotion()) {
            closeNow(menu);
        } else if (!menu.classList.contains(CLOSING_CLASS)) {
            menu.classList.add(CLOSING_CLASS);
            setTimeout(() => closeNow(menu), CLOSE_DURATION_MS);
        }
    });
}

export function bindSiteMenu(documentRef: Document = document, windowRef: Window = window): void {
    documentRef.addEventListener('click', (event) => {
        const target = event.target;
        if (!(target instanceof Element)) return;
        if (target.closest(`[${SITE_MENU_CLOSE_ATTRIBUTE}]`) || target.closest('.site-menu-panel a')) {
            closeMenus(documentRef);
        }
    });
    documentRef.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape' || !documentRef.querySelector(OPEN_MENU_SELECTOR)) return;
        closeMenus(documentRef, { restoreFocus: true });
    });
    windowRef.addEventListener('pageshow', () => closeMenus(documentRef, { animate: false }));
}
