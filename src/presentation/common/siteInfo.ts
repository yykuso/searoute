/** サイト運営者・問い合わせ先（サイト情報・プライバシーポリシー・航路一覧で共通） */
export const OPERATOR_NAME = 'ゎぃゎぃ';
export const OPERATOR_HANDLE = '@yy_kuso';
export const OPERATOR_TWITTER_URL = 'https://x.com/yy_kuso';
export const CONTACT_FORM_URL = '/contact';

/** サイトの案内ページへのリンク（ヘッダーのメニュー・フッターで共通。どちらも絶対パス） */
export const SITE_INFO_LINKS: ReadonlyArray<{ href: string; label: string }> = [
    { href: '/about', label: 'サイト情報' },
    { href: '/guide', label: 'ご利用方法' },
    { href: '/data', label: 'データ・ライセンス' },
    { href: '/terms', label: '利用規約' },
    { href: '/privacy', label: 'プライバシーポリシー' },
    { href: CONTACT_FORM_URL, label: 'お問い合わせ' },
];
