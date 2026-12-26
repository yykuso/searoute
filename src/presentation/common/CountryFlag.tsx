/** ISO 3166-1 の 2 文字を国旗の絵文字にする（KR → 🇰🇷） */
function flagEmoji(country: string): string {
    return String.fromCodePoint(...[...country].map((letter) => 0x1F1E6 + letter.charCodeAt(0) - 65));
}

/**
 * 国名の前に置く国旗。絵文字なので見た目は端末しだい（Windows の Chrome・Edge では国コードの 2 文字になる）
 * 飾りなので、読み上げ・検索・コピーの文字に混ざらないよう CSS（.country-flag）で出す
 */
export function CountryFlag({ country }: { country: string }) {
    return <span className="country-flag" data-flag={flagEmoji(country)} aria-hidden="true" />;
}
