/**
 * 検索結果・SNS に出る画像の URL。静的な head（pages/index.html・pages/routeList.html）にも同じ URL を書いている
 */

/** Twitter のカード用（twitter:image。1200×630、サイト名入り） */
export const SHARE_CARD_IMAGE_URL = 'https://searoute.info/img/share-card.png';
/** 検索結果用（1200×1200、文字なし）。Google は og:image も見るので、og:image にもこちらを使う */
export const SHARE_SQUARE_IMAGE_URL = 'https://searoute.info/img/share-square.png';

/** 検索結果に使ってほしい画像を伝える WebPage の構造化データ */
export function buildWebPageImageData(pageUrl: string): Record<string, unknown> {
    return {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        url: pageUrl,
        primaryImageOfPage: { '@type': 'ImageObject', url: SHARE_SQUARE_IMAGE_URL, width: 1200, height: 1200 },
    };
}
