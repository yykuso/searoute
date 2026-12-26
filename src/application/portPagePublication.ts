/**
 * 港ページ（/port/・/port/<placeId>/）の head（メタ情報・JSON-LD）を組み立てる純関数
 */
import { buildPortPagePath, regionLabel } from '../domain/portPage';
import type { PortPageView } from '../domain/portPage';
import { SHARE_CARD_IMAGE_URL, SHARE_SQUARE_IMAGE_URL, buildWebPageImageData } from './shareImages';

const SITE_TITLE = 'おでかけ航路マップ';
export const PORT_LIST_PATH = '/port/';
/** 説明文に並べる行き先の上限（長くなりすぎないように） */
const MAX_DESTINATIONS_IN_DESCRIPTION = 8;

function escapeHtml(value: string): string {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function jsonLdScript(data: unknown): string {
    const json = JSON.stringify(data).replace(/</g, '\\u003c');
    return `<script type="application/ld+json">${json}</script>`;
}

export function breadcrumbJsonLd(items: Array<{ name: string; item: string }>): string {
    return jsonLdScript({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: items.map((entry, index) => ({ '@type': 'ListItem', position: index + 1, name: entry.name, item: entry.item })),
    });
}

export function metaTags({ title, description, url, type }: { title: string; description: string; url: string; type: 'website' | 'article' }): string[] {
    const safeTitle = escapeHtml(title);
    const safeDescription = escapeHtml(description);
    const safeUrl = escapeHtml(url);
    return [
        `<title>${safeTitle}</title>`,
        `<meta name="description" content="${safeDescription}">`,
        `<link rel="canonical" href="${safeUrl}">`,
        `<meta property="og:url" content="${safeUrl}">`,
        `<meta property="og:title" content="${safeTitle}">`,
        `<meta property="og:description" content="${safeDescription}">`,
        `<meta property="og:type" content="${type}">`,
        `<meta property="og:image" content="${SHARE_SQUARE_IMAGE_URL}">`,
        '<meta property="og:image:width" content="1200">',
        '<meta property="og:image:height" content="1200">',
        '<meta name="twitter:card" content="summary_large_image">',
        `<meta name="twitter:title" content="${safeTitle}">`,
        `<meta name="twitter:description" content="${safeDescription}">`,
        `<meta name="twitter:image" content="${SHARE_CARD_IMAGE_URL}">`,
        jsonLdScript(buildWebPageImageData(url)),
    ];
}

export function buildPortListTitle(): string {
    return `港一覧 | ${SITE_TITLE}`;
}

export function buildPortListHead(siteUrl: string): string {
    const url = `${siteUrl}${PORT_LIST_PATH}`;
    return [
        ...metaTags({
            title: buildPortListTitle(),
            description: '全国の主な港・島から、そこを発着する航路と行ける場所をまとめて探せます。乗り場の位置も地図で確認できます。',
            url,
            type: 'website',
        }),
        breadcrumbJsonLd([{ name: SITE_TITLE, item: `${siteUrl}/` }, { name: '港一覧', item: url }]),
    ].join('\n');
}

export function buildPortPageTitle(view: PortPageView): string {
    return `${view.place.name}の航路・船の乗り場 | ${SITE_TITLE}`;
}

export function buildPortPageDescription(view: PortPageView): string {
    const { place, routes, destinations } = view;
    const sentences = [`${place.name}（${regionLabel(place.region)}）を発着する航路 ${routes.length} 本と行ける場所の一覧。`];
    if (destinations.length > 0) {
        const names = destinations.slice(0, MAX_DESTINATIONS_IN_DESCRIPTION).map((dest) => dest.place.name);
        sentences.push(`行き先：${names.join('・')}${destinations.length > names.length ? 'など' : ''}。`);
    }
    if (view.page.ports.length > 0) sentences.push(`乗り場：${view.page.ports.map((pier) => pier.name).join('・')}。`);
    return sentences.join('');
}

export function buildPortPageHead(view: PortPageView, siteUrl: string): string {
    const url = `${siteUrl}${buildPortPagePath(view.place.placeId)}`;
    return [
        ...metaTags({ title: buildPortPageTitle(view), description: buildPortPageDescription(view), url, type: 'article' }),
        breadcrumbJsonLd([
            { name: SITE_TITLE, item: `${siteUrl}/` },
            { name: '港一覧', item: `${siteUrl}${PORT_LIST_PATH}` },
            { name: view.place.name, item: url },
        ]),
    ].join('\n');
}
