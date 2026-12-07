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

function closeMenus(documentRef: Document, restoreFocus: boolean): void {
    documentRef.querySelectorAll<HTMLDetailsElement>(OPEN_MENU_SELECTOR).forEach((menu) => {
        menu.open = false;
        if (restoreFocus) menu.querySelector('summary')?.focus();
    });
}

export function bindSiteMenu(documentRef: Document = document, windowRef: Window = window): void {
    documentRef.addEventListener('click', (event) => {
        const target = event.target;
        if (!(target instanceof Element)) return;
        if (target.closest(`[${SITE_MENU_CLOSE_ATTRIBUTE}]`) || target.closest('.site-menu-panel a')) {
            closeMenus(documentRef, false);
        }
    });
    documentRef.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape' || !documentRef.querySelector(OPEN_MENU_SELECTOR)) return;
        closeMenus(documentRef, true);
    });
    windowRef.addEventListener('pageshow', () => closeMenus(documentRef, false));
}
