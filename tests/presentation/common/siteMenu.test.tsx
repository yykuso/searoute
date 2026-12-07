// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { SiteFooter } from '../../../src/presentation/common/SiteFooter';
import { SiteHeader } from '../../../src/presentation/common/SiteHeader';
import { SITE_INFO_LINKS } from '../../../src/presentation/common/siteInfo';
import { bindSiteMenu } from '../../../src/presentation/common/siteMenuBinding';

const EXPECTED_HREFS = ['/about', '/guide', '/data', '/terms', '/privacy', '/contact'];

function openMenu(): HTMLDetailsElement {
    const menu = document.querySelector<HTMLDetailsElement>('details.site-menu') as HTMLDetailsElement;
    menu.open = true;
    return menu;
}

beforeAll(() => {
    // document への登録は 1 回だけ（実際のページと同じ）
    bindSiteMenu(document, window);
});

afterEach(cleanup);

describe('SiteMenu', () => {
    it('ヘッダー右端のメニューに、サイトの案内ページへのリンクを並べる（ヘッダーの「ご案内」と重なるサイト情報は除く。フッターは全部）', () => {
        render(<SiteHeader rootHref="./" current="map" variant="map" />);
        const summary = document.querySelector('header details.site-menu > summary');
        expect(summary?.textContent).toBe('その他');
        const links = [...document.querySelectorAll('header nav[aria-label="サイトの案内"] a')];
        expect(links.map((element) => element.getAttribute('href'))).toEqual(EXPECTED_HREFS.filter((href) => href !== '/about'));
        expect(SITE_INFO_LINKS.map(({ href }) => href)).toEqual(EXPECTED_HREFS);

        cleanup();
        render(<SiteFooter />);
        const footerLinks = [...document.querySelectorAll('footer a')];
        expect(footerLinks.map((element) => element.getAttribute('href'))).toEqual(EXPECTED_HREFS);
    });

    it('×ボタン・背景・リンクのクリックで閉じる', () => {
        render(<SiteHeader rootHref="/" current={null} />);
        const close = document.querySelector('.site-menu-panel button[aria-label="閉じる"]') as HTMLElement;
        const backdrop = document.querySelector('.site-menu-backdrop') as HTMLElement;
        const link = document.querySelector('.site-menu-panel a') as HTMLAnchorElement;
        link.addEventListener('click', (event) => event.preventDefault());

        for (const target of [close, backdrop, link]) {
            const menu = openMenu();
            fireEvent.click(target);
            expect(menu.open).toBe(false);
        }
    });

    it('パネル内のリンク以外の場所（見出し）をクリックしても閉じない', () => {
        render(<SiteHeader rootHref="/" current={null} />);
        const menu = openMenu();
        fireEvent.click(document.querySelector('.site-menu-panel p') as HTMLElement);
        expect(menu.open).toBe(true);
    });

    it('Esc キーで閉じ、メニューボタンにフォーカスを戻す', () => {
        render(<SiteHeader rootHref="/" current={null} />);
        const menu = openMenu();
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(menu.open).toBe(false);
        expect(document.activeElement).toBe(menu.querySelector('summary'));
    });

    it('閉じているときの Esc キーではフォーカスを動かさない', () => {
        render(<SiteHeader rootHref="/" current={null} />);
        const link = document.querySelector('header nav[aria-label="メイン"] a') as HTMLAnchorElement;
        link.focus();
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(document.activeElement).toBe(link);
    });

    it('戻る操作でページが復元されたら（pageshow）閉じる', () => {
        render(<SiteHeader rootHref="/" current={null} />);
        const menu = openMenu();
        window.dispatchEvent(new Event('pageshow'));
        expect(menu.open).toBe(false);
    });
});
