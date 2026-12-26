// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { bindAnchorScroll } from '../../../src/presentation/routeList/anchorScroll';

afterEach(() => {
    history.replaceState(null, '', '/');
    document.body.innerHTML = '';
});

describe('bindAnchorScroll', () => {
    it('途中で切れた # でも例外を出さない（この後のメニューや検索の起動を止めない）', () => {
        history.replaceState(null, '', '/#%E3%81');
        expect(bindAnchorScroll).not.toThrow();
    });

    it('# の見出しへ動かす', () => {
        document.body.innerHTML = '<h2 id="korea">韓国</h2>';
        const heading = document.getElementById('korea')!;
        heading.scrollIntoView = vi.fn();
        history.replaceState(null, '', '/#korea');
        bindAnchorScroll();
        expect(heading.scrollIntoView).toHaveBeenCalled();
        dispatchEvent(new Event('wheel'));
    });
});
