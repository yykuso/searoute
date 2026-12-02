/** 地図以外の全ページで共通の見出しの見た目 */
export const PAGE_TITLE_CLASS = 'mt-0.5 mb-3 text-xl leading-snug font-bold sm:text-2xl';

/** h2 の帯（色・文字だけ。航路一覧の固定見出しは高さと位置を別に決める） */
export const HEADING_BAND_CLASS = 'border-l-4 border-(--rl-sea-deep) bg-(--rl-sea-tint) px-3 text-[17px] font-bold text-(--rl-sea-ink)';

/** h2。見出しの中身は帯より内側に寄せて（左右 1rem）、見出しに属することが分かるようにする */
export const SECTION_HEADING_CLASS = `mt-8 mb-3 py-1.5 ${HEADING_BAND_CLASS}`;
