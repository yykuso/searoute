/**
 * 地図以外の全ページ共通のフッター（サイトの案内ページ・お問い合わせへのリンクとコピーライト）
 * マップ・航路一覧・港一覧は固定ヘッダーに常に出ているので、ここには置かない
 */
import { CONTACT_FORM_URL, OPERATOR_HANDLE, OPERATOR_NAME } from './siteInfo';

const LINKS = [
    { href: '/about', label: 'サイト情報' },
    { href: '/data', label: 'データ・ライセンス' },
    { href: '/terms', label: '利用規約' },
    { href: '/privacy', label: 'プライバシーポリシー' },
];
const LINK_CLASS = 'inline-block py-1 text-(--rl-sea-ink) underline';

export function SiteFooter() {
    return (
        <footer className="border-t border-slate-200 px-3 py-4 text-center text-xs text-slate-500">
            <nav aria-label="サイトの案内">
                <ul className="m-0 flex list-none flex-wrap justify-center gap-x-4 p-0">
                    {LINKS.map(({ href, label }) => (
                        <li key={href}><a href={href} className={LINK_CLASS}>{label}</a></li>
                    ))}
                    <li><a href={CONTACT_FORM_URL} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>お問い合わせ</a></li>
                </ul>
            </nav>
            <p className="mt-2 mb-0">{`おでかけ航路マップ © ${OPERATOR_NAME}（${OPERATOR_HANDLE}）`}</p>
        </footer>
    );
}
