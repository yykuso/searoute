/**
 * Wikipedia API で航路に登録された記事の画像を取得する（ImageSearchPort の実装）
 * 表示用HTMLの生成は presentation 側で行う
 */
import type { ImageSearchPort, ShipImage } from '../../application/ports';
import type { WikipediaLink } from '../../domain/routePage';

interface WikipediaPageImagesResponse {
    query?: { pages?: Record<string, { thumbnail?: { source?: string }; pageimage?: string }> };
}

interface ExtMetadataValue {
    value?: string;
}

interface WikipediaImageInfoResponse {
    query?: {
        pages?: Record<string, {
            imageinfo?: Array<{
                descriptionurl?: string;
                extmetadata?: Record<string, ExtMetadataValue | undefined>;
            }>;
        }>;
    };
}

type ImageCredit = Pick<ShipImage, 'filePageUrl' | 'artist' | 'license' | 'licenseUrl'>;

const API_BASE = 'https://ja.wikipedia.org/w/api.php';

/** extmetadata の値は HTML を含むため、タグと主な文字参照を除いたテキストにする */
export function htmlToText(html: string | undefined): string | undefined {
    if (!html) return undefined;
    const text = html
        .replace(/<[^>]*>/g, ' ')
        .replace(/&nbsp;/g, ' ')
        .replace(/&quot;/g, '"')
        .replace(/&#0?39;/g, "'")
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&')
        .replace(/\s+/g, ' ')
        .trim();
    return text || undefined;
}

/**
 * 画像ファイルの作者・ライセンスを取得する（prop=imageinfo&iiprop=extmetadata）
 * 取得できなくても画像は表示したいので、失敗時は空のオブジェクトを返す
 */
async function fetchImageCredit(fileName: string): Promise<ImageCredit> {
    try {
        const url = `${API_BASE}?action=query&titles=${encodeURIComponent(`File:${fileName}`)}&prop=imageinfo&iiprop=url|extmetadata&iiextmetadatafilter=Artist|LicenseShortName|LicenseUrl&format=json&origin=*`;
        const res = await fetch(url);
        if (!res.ok) return {};
        const data = await res.json() as WikipediaImageInfoResponse;
        const page = Object.values(data?.query?.pages ?? {})[0];
        const info = page?.imageinfo?.[0];
        if (!info) return {};
        const meta = info.extmetadata ?? {};
        return {
            filePageUrl: info.descriptionurl,
            artist: htmlToText(meta.Artist?.value),
            license: htmlToText(meta.LicenseShortName?.value),
            licenseUrl: meta.LicenseUrl?.value || undefined,
        };
    } catch {
        return {};
    }
}

/**
 * 記事タイトルからサムネイル画像URL・画像の作者とライセンスを返す（検索はしない）
 */
export async function fetchWikipediaPageImage(pageTitle: string): Promise<ShipImage | null> {
    const imgUrl = `${API_BASE}?action=query&titles=${encodeURIComponent(pageTitle)}&prop=pageimages&piprop=thumbnail|name&pithumbsize=400&format=json&origin=*`;
    const imgRes = await fetch(imgUrl);
    if (!imgRes.ok) return null;
    const imgData = await imgRes.json() as WikipediaPageImagesResponse;
    const page = Object.values(imgData?.query?.pages ?? {})[0];
    const src = page?.thumbnail?.source ?? null;
    if (!src) return null;

    const credit = page?.pageimage ? await fetchImageCredit(page.pageimage) : {};
    return { src, title: pageTitle, ...credit };
}

/**
 * 航路データに登録された Wikipedia 記事の 1 つ目の画像を返す。記事が無い・画像が無い・失敗なら null
 */
export async function findRouteImage(links: WikipediaLink[] | undefined): Promise<ShipImage | null> {
    const first = links?.[0];
    if (!first?.title) return null;
    try {
        return await fetchWikipediaPageImage(first.title);
    } catch {
        return null;
    }
}

export const wikipediaImageSearch: ImageSearchPort = { findRouteImage };
