/**
 * 港一覧（/port/）と港ページ（/port/<placeId>/）
 * - ビルド時に renderToString で静的 HTML にする。本文は JS なしで読める（港ページの地図だけ後から差し込む）
 * - /port/ 配下に置くので、リンクはすべて絶対パス
 */
import { getRouteInfoFromNote } from '../../domain/route';
import { buildRouteDetailPath } from '../../domain/routePage';
import { routeBarStyle } from '../common/routeLineLayers';
import { buildPortPagePath, regionLabel } from '../../domain/portPage';
import type { PortListGroup, PortPageView, PortPlace } from '../../domain/portPage';
import { PAGE_TITLE_CLASS, SECTION_HEADING_CLASS } from '../common/headingStyles';
import { SiteFooter } from '../common/SiteFooter';
import { Breadcrumbs } from '../common/Breadcrumbs';
import { SiteHeader } from '../common/SiteHeader';
import { HERE_COLOR, PORT_FILL_COLOR, PORT_STROKE_COLOR } from '../common/portPointColors';

const NOTICE = '航路の線や港の位置は探索を支援するための情報で、実際の運航経路や乗り場を厳密に示すものではありません。'
    + '最新の運航状況・料金・予約・時刻表は運航事業者の公式サイトで確認してください。';

const BADGE_CLASS = 'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs';
const SEA_BADGE_CLASS = `${BADGE_CLASS} border-(--rl-sea) bg-(--rl-sea-tint) text-(--rl-sea-ink)`;
const NOTE_BADGE_CLASSES: Record<string, string> = {
    season: `${BADGE_CLASS} border-(--rl-season-bar) bg-(--rl-season-bg) text-slate-800`,
    suspend: `${BADGE_CLASS} border-(--rl-suspend-bar) bg-(--rl-suspend-bg) text-slate-800`,
};
const CHIP_CLASS = 'inline-flex items-baseline gap-1 rounded-lg border px-2.5 py-1 no-underline';
const LINK_CHIP_CLASS = `${CHIP_CLASS} border-(--rl-sea-deep) bg-white text-(--rl-sea-ink) hover:bg-(--rl-sea-tint)`;
/** 港ページのない地名（航路が 1 本だけなら航路詳細ページへ） */
const MUTED_CHIP_CLASS = `${CHIP_CLASS} border-dashed border-slate-300 bg-white text-slate-600`;
const COUNT_CLASS = 'text-xs text-slate-500';
const AREA_LINK_CLASS = 'inline-block rounded-full border border-(--rl-sea) bg-(--rl-sea-tint) px-3 py-1 text-xs text-(--rl-sea-ink) no-underline hover:bg-white';

function placeLabel(place: PortPlace): string {
    return place.region.length === 2 && !/^\d/.test(place.region) ? `${place.name}（${regionLabel(place.region)}）` : place.name;
}

export function PortListPage({ groups }: { groups: PortListGroup[] }) {
    return (
        <div className="port-list-page min-h-screen bg-white text-sm text-slate-800">
            <SiteHeader rootHref="/" current="port" />
            <main className="mx-auto max-w-240 px-3 pt-3 pb-10">
                <Breadcrumbs trail={[]} current="港一覧" />
                <h1 className={PAGE_TITLE_CLASS}>港一覧</h1>
                <p className="mt-0 mb-3 text-slate-600">主な港・島ごとに、発着する航路と行ける場所をまとめています。数字は発着する航路の数です。</p>
                <nav aria-label="地方" className="mb-2">
                    <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
                        {groups.map((group) => (
                            <li key={group.area}>
                                <a href={`#area-${group.area}`} className={AREA_LINK_CLASS}>{group.label}</a>
                            </li>
                        ))}
                    </ul>
                </nav>
                {groups.map((group) => (
                    <section key={group.area} id={`area-${group.area}`} className="scroll-mt-[calc(var(--rl-header-h)+0.5rem)]">
                        <h2 className={SECTION_HEADING_CLASS}>{group.label}</h2>
                        {group.prefectures.map((pref) => (
                            <div key={pref.region} className="mx-4 grid grid-cols-[4.5em_1fr] items-start gap-x-2 border-b border-slate-100 py-1.5 last:border-b-0">
                                <h3 className="m-0 pt-1 text-xs font-semibold text-slate-500">{pref.label}</h3>
                                <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
                                    {pref.places.map((place) => (
                                        <li key={place.placeId}>
                                            <a href={buildPortPagePath(place.placeId)} className={LINK_CHIP_CLASS}>
                                                {place.name}
                                                <span className={COUNT_CLASS}>{place.routeIds.length}</span>
                                            </a>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </section>
                ))}
                <p className="mt-5 rounded-lg bg-slate-50 px-3 py-2.5 text-xs leading-relaxed text-slate-500">{NOTICE}</p>
            </main>
            <SiteFooter />
        </div>
    );
}

export function PortPage({ view }: { view: PortPageView }) {
    const { place, page, routes, destinations, loopCount } = view;
    const mapData = {
        routes: routes.map(({ route }) => ({ routeId: route.routeId, layer: route.layer })),
        ports: page.ports.map(({ name, lon, lat }) => ({ name, lon, lat })),
        destPorts: page.destPorts.map(({ name, lon, lat }) => ({ name, lon, lat })),
    };
    return (
        <div className="port-page min-h-screen bg-white text-sm text-slate-800">
            <SiteHeader rootHref="/" current="port" />
            <main className="mx-auto max-w-240 px-3 pt-3 pb-10">
                <Breadcrumbs trail={[{ label: '港一覧', href: '/port/' }]} current={place.name} />
                <h1 className={PAGE_TITLE_CLASS}>{place.name}の航路・乗り場</h1>
                <div className="mb-3.5 flex flex-wrap gap-1.5">
                    <span className={SEA_BADGE_CLASS}>{place.kind === 'island' ? '島' : 'まち'}</span>
                    <span className={SEA_BADGE_CLASS}>{regionLabel(place.region)}</span>
                    <span className={SEA_BADGE_CLASS}>航路 {routes.length}</span>
                    <span className={SEA_BADGE_CLASS}>乗り場 {page.ports.length}</span>
                </div>

                <div
                    id="port-map"
                    data-map={JSON.stringify(mapData)}
                    aria-label={`${place.name}の乗り場と航路の地図`}
                    className="h-[280px] w-full overflow-hidden rounded-[10px] border border-(--rl-sea) bg-(--rl-sea-tint) min-[601px]:h-[360px]"
                />
                <p className="mt-1 mb-0 text-xs text-slate-500">
                    <span className="mr-1 inline-block size-2.5 rounded-full align-[-1px]" style={{ background: HERE_COLOR }} />
                    {place.name}の乗り場
                    <span className="mr-1 ml-3 inline-block size-2.5 rounded-full align-[-1px]" style={{ background: PORT_FILL_COLOR, border: `2px solid ${PORT_STROKE_COLOR}` }} />
                    行き先の乗り場
                </p>

                <h2 className={SECTION_HEADING_CLASS}>{place.name}から行ける場所</h2>
                <ul className="mx-4 my-0 flex list-none flex-wrap gap-1.5 p-0">
                    {destinations.map(({ place: dest, count, href }) => (
                        <li key={dest.placeId}>
                            {href ? (
                                <a href={href} className={dest.hasPage ? LINK_CHIP_CLASS : MUTED_CHIP_CLASS}>
                                    {placeLabel(dest)}
                                    <span className={COUNT_CLASS}>{count}</span>
                                </a>
                            ) : (
                                <span className={MUTED_CHIP_CLASS}>
                                    {placeLabel(dest)}
                                    <span className={COUNT_CLASS}>{count}</span>
                                </span>
                            )}
                        </li>
                    ))}
                    {loopCount > 0 && (
                        <li><span className={MUTED_CHIP_CLASS}>周遊・遊覧<span className={COUNT_CLASS}>{loopCount}</span></span></li>
                    )}
                </ul>

                <h2 className={SECTION_HEADING_CLASS}>発着する航路（{routes.length}）</h2>
                <ul className="mx-4 my-0 list-none p-0">
                    {routes.map(({ route, record, pierNames, dests }) => {
                        const noteLabel = getRouteInfoFromNote(record.note);
                        return (
                            <li key={route.routeId} className="border-b border-l-4 border-b-slate-200 py-2 pl-2" style={routeBarStyle(record)}>
                                {record.businessName && <div className="text-xs font-semibold text-(--rl-sea-ink)">{record.businessName}</div>}
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <a href={buildRouteDetailPath(record.routeId)} className="font-bold text-(--rl-sea-ink) underline">
                                        {record.routeName || record.routeId}
                                    </a>
                                    {noteLabel && record.note && <span className={NOTE_BADGE_CLASSES[record.note]}>{noteLabel}</span>}
                                </div>
                                <div className="mt-0.5 text-xs text-slate-500">
                                    {dests.length > 0 ? `行き先：${dests.map((dest) => dest.name).join('・')}` : '周遊・遊覧'}
                                    {pierNames.length > 0 && `｜乗り場：${pierNames.join('・')}`}
                                    {record.freqInfo && `｜${record.freqInfo}`}
                                </div>
                                {record.info && <div className="mt-0.5 text-xs text-slate-500">{record.info}</div>}
                            </li>
                        );
                    })}
                </ul>

                <h2 className={SECTION_HEADING_CLASS}>乗り場（{page.ports.length}）</h2>
                <dl className="mx-4 my-0 grid grid-cols-[8em_1fr] border-t border-slate-200 min-[601px]:grid-cols-[11em_1fr]">
                    {page.ports.map((pier) => {
                        const used = routes.filter(({ route }) => route.portIds.includes(pier.portId));
                        return (
                            <div key={pier.portId} className="contents">
                                <dt className="border-b border-slate-200 bg-(--rl-sea-tint) px-2 py-2.5 font-semibold text-(--rl-sea-ink)">{pier.name}</dt>
                                <dd className="m-0 border-b border-slate-200 px-2 py-2.5">
                                    {pier.guide && <p className="m-0 mb-1">{pier.guide}</p>}
                                    <span className="text-xs text-slate-500">{used.map(({ record }) => record.routeName || record.routeId).join('、')}</span>
                                </dd>
                            </div>
                        );
                    })}
                </dl>

                <p className="mt-5 rounded-lg bg-slate-50 px-3 py-2.5 text-xs leading-relaxed text-slate-500">{NOTICE}</p>
            </main>
            <SiteFooter />
        </div>
    );
}
