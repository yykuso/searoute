/**
 * sitemap.xml の生成（ビルド時に vite.config.ts の prerender プラグインから呼ぶ）
 * URL は Cloudflare Workers の正規形（index.html → ディレクトリ、foo.html → foo）に合わせる。
 * lastmod はビルド時刻にすると全ページが毎回同じ値になり検索エンジンに無視されるため、
 * 航路詳細ページは情報確認日（lastChecked）を使い、確かな更新日が無いページには付けない
 */
import type { RoutePageRecord } from '../domain/routePage';

const W3C_DATE = /^\d{4}-\d{2}-\d{2}$/;

function escapeXml(text: string): string {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

function urlEntry(loc: string, lastmod?: string): string {
    const lastmodTag = lastmod && W3C_DATE.test(lastmod) ? `<lastmod>${lastmod}</lastmod>` : '';
    return `  <url><loc>${escapeXml(loc)}</loc>${lastmodTag}</url>`;
}

/** ビルド成果物の HTML ファイル名を Cloudflare Workers の正規パスにする（index.html → ''、foo.html → foo） */
export function toCanonicalPath(fileName: string): string {
    return fileName.replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, '');
}

/**
 * @param pageFiles 航路詳細以外のページの HTML ファイル名（index.html, routeList.html など。404.html は含めない）
 * @param extraPaths そのほかのページのパス（港一覧・港ページ。/port/ など）
 */
export function buildSitemapXml(pageFiles: string[], routePages: RoutePageRecord[], siteUrl: string, extraPaths: string[] = []): string {
    const entries = [
        ...pageFiles.map((fileName) => urlEntry(`${siteUrl}/${toCanonicalPath(fileName)}`)),
        ...routePages.map((record) => urlEntry(`${siteUrl}/route/${encodeURIComponent(record.routeId)}/`, record.lastChecked)),
        ...extraPaths.map((path) => urlEntry(`${siteUrl}${path}`)),
    ];
    return [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...entries,
        '</urlset>',
        '',
    ].join('\n');
}
