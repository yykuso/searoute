/**
 * パンくずリスト（トップ＝地図画面以外の全ページ）
 * 先頭は常にトップ（おでかけ航路マップ）。最後の項目は現在のページで、リンクにせず aria-current="page" を付ける
 * 構造化データ（BreadcrumbList）は各ページの head の JSON-LD に同じ並びで書く
 */
export interface BreadcrumbItem {
    label: string;
    href: string;
}

const LINK_CLASS = 'text-(--rl-sea-ink) underline';

export function Breadcrumbs({ trail, current }: { trail: BreadcrumbItem[]; current: string }) {
    const items: BreadcrumbItem[] = [{ label: 'おでかけ航路マップ', href: '/' }, ...trail];
    return (
        <nav aria-label="パンくずリスト" className="mt-1 mb-3 text-xs text-slate-500">
            <ol className="flex flex-wrap items-center gap-x-1">
                {items.map(({ label, href }) => (
                    <li key={href}><a href={href} className={LINK_CLASS}>{label}</a> ›</li>
                ))}
                <li aria-current="page">{current}</li>
            </ol>
        </nav>
    );
}
