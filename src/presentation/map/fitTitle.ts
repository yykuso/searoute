/**
 * ドロワーのタイトルを 1 行に収める文字サイズ
 * 大きい順に試して 1 行に入るものを選ぶ。最小でも入らなければ最小サイズで折り返す（文節で折る）
 */
export const TITLE_FONT_SIZES = [18, 16, 14] as const;

export interface TitleFit {
    px: number;
    wrap: boolean;
}

/**
 * @param measureWidth 文字サイズ px で 1 行に並べたときの幅
 * @param availableWidth タイトルに使える幅（0 なら測れないので既定のまま）
 */
export function fitTitleFontSize(measureWidth: (px: number) => number, availableWidth: number): TitleFit {
    if (availableWidth <= 0) return { px: TITLE_FONT_SIZES[0], wrap: true };
    for (const px of TITLE_FONT_SIZES) {
        if (measureWidth(px) <= availableWidth) return { px, wrap: false };
    }
    return { px: TITLE_FONT_SIZES[TITLE_FONT_SIZES.length - 1], wrap: true };
}

/** タイトル要素を実際に測って文字サイズを決め、style に反映する */
export function applyTitleFit(titleEl: HTMLElement, containerEl: HTMLElement): TitleFit {
    const { style } = titleEl;
    style.whiteSpace = 'nowrap';
    style.display = 'inline-block';
    const fit = fitTitleFontSize((px) => {
        style.fontSize = `${px}px`;
        return titleEl.scrollWidth;
    }, containerEl.clientWidth);
    style.fontSize = `${fit.px}px`;
    style.whiteSpace = fit.wrap ? 'normal' : 'nowrap';
    style.display = '';
    // 折り返すときは文節の切れ目で折る（Chrome・Edge のみ。ほかは従来どおり）
    style.setProperty('word-break', fit.wrap ? 'auto-phrase' : '');
    return fit;
}
