/**
 * Wikipedia API を使って船・会社の画像を検索する（ImageSearchPort の実装）
 * 表示用HTMLの生成は presentation 側で行う
 */
import type { ImageSearchPort, ShipImage } from '../../application/ports';

interface WikipediaSearchResponse {
    query?: { search?: Array<{ title: string }> };
}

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
 * Wikipedia でクエリを検索し、サムネイル画像URL・ページタイトル・画像の作者とライセンスを返す
 */
export async function fetchWikipediaImage(query: string): Promise<ShipImage | null> {
    // Step1: ページタイトルを検索
    const searchUrl = `${API_BASE}?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json&origin=*`;
    const searchRes = await fetch(searchUrl);
    if (!searchRes.ok) return null;
    const searchData = await searchRes.json() as WikipediaSearchResponse;
    const hit = searchData?.query?.search?.[0];
    if (!hit) return null;
    const pageTitle = hit.title;

    // Step2: そのページのサムネイル画像を取得
    const imgUrl = `${API_BASE}?action=query&titles=${encodeURIComponent(pageTitle)}&prop=pageimages&piprop=thumbnail|name&pithumbsize=400&format=json&origin=*`;
    const imgRes = await fetch(imgUrl);
    if (!imgRes.ok) return null;
    const imgData = await imgRes.json() as WikipediaPageImagesResponse;
    const pages = imgData?.query?.pages;
    if (!pages) return null;
    const page = Object.values(pages)[0];
    const src = page?.thumbnail?.source ?? null;
    if (!src) return null;

    // Step3: 画像ファイルの作者・ライセンスを取得
    const credit = page?.pageimage ? await fetchImageCredit(page.pageimage) : {};
    return { src, title: pageTitle, ...credit };
}

/**
 * 「会社名 + 船名」で検索し、ヒットしなければ「会社名」のみで再試行
 * shipName が null/空のときは null
 * @param shipName - カンマ区切りの船名（最初の1隻を使用）
 */
export async function findShipImage(shipName: string | null | undefined, businessName: string): Promise<ShipImage | null> {
    if (!shipName) return null;

    const firstShip = shipName.split(',')[0].trim();

    let result = businessName
        ? await fetchWikipediaImage(`${businessName} ${firstShip}`)
        : null;

    if (!result && businessName) {
        result = await fetchWikipediaImage(businessName);
    }

    return result;
}

export const wikipediaImageSearch: ImageSearchPort = { findShipImage };
