/**
 * 詳細ドロワー本文（航路・港湾・座標）
 * application の DrawerBody 表示モデルを JSX に変換する
 */
import { useState } from 'react';
import type { ReactNode } from 'react';
import type { PortDrawerPlace, PortDrawerRoute } from '../../application/portDrawerInfo';
import type { ShipImage } from '../../application/ports';
import type { DrawerActions, DrawerBody as DrawerBodyModel } from '../../application/viewModels/drawerViewModel';
import { AIR_ROUTE_COLORS } from '../../config/mapColors';
import { getAirportName, groupByCountry } from '../../domain/airRoute';
import type { AirDestination, AirDestinations } from '../../domain/airRoute';
import { getRouteInfoFromNote } from '../../domain/route';
import { ROUTE_PAGE_LAYERS, buildRouteDetailPath, splitDurationInfo } from '../../domain/routePage';
import { summarizeCarriage } from '../../domain/seaRoute';
import type { CruiseDetails, CruiseProperties, PortProperties, RouteDetails, RouteProperties } from '../../domain/seaRoute';
import { Icon } from '../common/Icon';

/** URL からホスト名を取得 */
export function getLinkHostname(url: string): string {
    try {
        return new URL(url).hostname;
    } catch {
        return url;
    }
}

/** カンマ区切り文字列をブロック行に変換 */
function BlockLines({ value, prefix = '' }: { value: string; prefix?: string }) {
    return (
        <>
            {value.split(', ').map((item, index) => (
                <span className="block" key={index}>{prefix}{item.trim()}</span>
            ))}
        </>
    );
}

/** タイトル下の線の色（線はスクロールしないヘッダー側に DetailDrawer が描く） */
export function getDrawerAccentColor(body: DrawerBodyModel): string {
    switch (body.kind) {
        case 'route': return body.properties.color || '#e5e7eb';
        case 'port': return '#505050';
        case 'cruise': return body.properties.color || '#dc2626';
        case 'cruiseList': return '#dc2626';
        case 'airport': return AIR_ROUTE_COLORS.domestic;
        case 'coord': return '#60a5fa';
    }
}

interface DrawerSectionProps {
    iconClass: string;
    title: string;
    titleColorClass: string;
    iconColorClass: string;
    children?: ReactNode;
}

function DrawerSection({ iconClass, title, titleColorClass, iconColorClass, children }: DrawerSectionProps) {
    if (!children) {
        return null;
    }

    return (
        <div className="mb-3 pb-2 border-b border-slate-200 flex items-center">
            <h3 className={`flex items-center justify-between text-xs font-semibold ${titleColorClass} w-24 min-w-24 text-center mr-2`}>
                <Icon className={`${iconClass} fa-fw mr-1 ${iconColorClass}`} /><span className="mx-auto">{title}</span>
            </h3>
            {children}
        </div>
    );
}

const ROUTE_ACTION_CLASS = 'min-w-0 flex-1 text-left text-gray-800 text-xs cursor-pointer hover:text-blue-600 underline hover:underline transition-colors';
const LINK_CLASS = 'text-gray-800 underline text-xs hover:text-blue-600 transition-all duration-200 rounded';

const NOTE_BADGE_CLASSES: Record<string, string> = {
    season: 'border-yellow-500 bg-yellow-50',
    suspend: 'border-red-500 bg-red-50',
};

/** 航路詳細ページ（/route/<id>/）がある航路レイヤーか */
function hasRouteDetailPage(sourceId: string): boolean {
    return Object.values(ROUTE_PAGE_LAYERS).some((layer) => layer.sourceId === sourceId);
}

const CREDIT_LINK_CLASS = 'underline hover:text-blue-500 transition-colors';

/** 画像の作者・ライセンス表記（取得できた項目だけ出す。何もなければ画像ページへのリンクだけ） */
function ShipImageCredit({ image }: { image: ShipImage }) {
    const { artist, license, licenseUrl, filePageUrl } = image;
    if (!artist && !license && !filePageUrl) return null;
    return (
        <p className="ship-image-credit text-[10px] leading-tight text-slate-400 text-right truncate" title={[artist, license].filter(Boolean).join(' / ')}>
            {'画像: '}
            {artist && <span>{artist}</span>}
            {artist && license && ' / '}
            {license && (licenseUrl
                ? <a href={licenseUrl} target="_blank" rel="noopener noreferrer license" className={CREDIT_LINK_CLASS}>{license}</a>
                : <span>{license}</span>)}
            {filePageUrl && <>
                {(artist || license) && ' '}
                <a href={filePageUrl} target="_blank" rel="noopener noreferrer" className={CREDIT_LINK_CLASS}>{artist || license ? '(詳細)' : '画像の出典'}</a>
            </>}
        </p>
    );
}

function ShipImageView({ image }: { image: ShipImage }) {
    const pageUrl = `https://ja.wikipedia.org/wiki/${encodeURIComponent(image.title)}`;
    return (
        <>
            <img src={image.src} alt={image.title} className="rounded w-full object-cover max-h-36" width="400" height="400" />
            <a href={pageUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-slate-400 mt-0.5 truncate block text-right underline hover:text-blue-500 transition-colors">{image.title} - Wikipedia</a>
            <ShipImageCredit image={image} />
        </>
    );
}

export function SeaRouteDrawerBody({ properties, details = {}, sourceId, shipImage = null, actions }: {
    properties: RouteProperties;
    details?: RouteDetails;
    sourceId?: string;
    shipImage?: ShipImage | null;
    actions: Pick<DrawerActions, 'zoomToRoute' | 'zoomToRouteSection'>;
}) {
    const routeId = String(properties.routeId || '');
    const lineId = String(properties.lineId || '');
    const source = sourceId || '';
    const routeName = properties.routeName || 'N/A';
    // 広域のタイルは区間の港名を持たない（そのときは「選択部分」を出さない）
    const sectionName = properties.portName1 || properties.portName2
        ? `${properties.portName1 || 'N/A'}～${properties.portName2 || 'N/A'}`
        : null;
    const url = details.url || properties.url || '';

    const freqInfo = details.freqInfo || properties.freqInfo;
    const info = details.info || properties.info;
    const shipName = details.shipName || properties.shipName;
    const note = details.note || properties.note;
    const noteLabel = getRouteInfoFromNote(note);
    const durations = splitDurationInfo(details.durationInfo);
    const detailPagePath = routeId && hasRouteDetailPage(source) ? buildRouteDetailPath(routeId) : null;

    const { available: availableCarriages, allUnavailable } = summarizeCarriage(properties);
    let carriageBody: ReactNode = null;
    if (availableCarriages.length > 0) {
        carriageBody = (
            <div className="text-gray-800 text-xs">
                {availableCarriages.map((label, index) => [index > 0 ? '・' : null, <span key={label}>{label}</span>])}
            </div>
        );
    } else if (allUnavailable) {
        carriageBody = <div className="text-gray-800 text-xs">不可</div>;
    }

    return (
        <>
            {noteLabel && (
                <div className="mb-3">
                    <span className={`inline-block rounded-full border px-2.5 py-0.5 text-xs text-slate-800 ${NOTE_BADGE_CLASSES[note as string] ?? ''}`}>{noteLabel}</span>
                </div>
            )}
            <DrawerSection iconClass="fas fa-route" title="航路" titleColorClass="text-blue-600" iconColorClass="text-blue-500">
                <button
                    type="button"
                    className={ROUTE_ACTION_CLASS}
                    data-drawer-action="zoom-route"
                    data-route-id={routeId}
                    data-source-id={source}
                    onClick={() => actions.zoomToRoute(routeId, source)}
                >{routeName}</button>
            </DrawerSection>
            <DrawerSection iconClass="fas fa-map-pin" title="選択部分" titleColorClass="text-green-600" iconColorClass="text-green-500">
                {sectionName ? <button
                    type="button"
                    className={ROUTE_ACTION_CLASS}
                    data-drawer-action="zoom-route-section"
                    data-route-id={routeId}
                    data-line-id={lineId}
                    data-source-id={source}
                    onClick={() => actions.zoomToRouteSection(routeId, lineId, source)}
                >{sectionName}</button> : null}
            </DrawerSection>
            <DrawerSection iconClass="fas fa-rotate" title="運行頻度" titleColorClass="text-red-600" iconColorClass="text-red-500">
                {freqInfo ? <div className="text-gray-800 text-xs"><BlockLines value={freqInfo} /></div> : null}
            </DrawerSection>
            <DrawerSection iconClass="fas fa-clock" title="乗船時間" titleColorClass="text-teal-600" iconColorClass="text-teal-500">
                {durations.length > 0 ? (
                    <div className="text-gray-800 text-xs">
                        {durations.map((text, index) => <span className="block" key={index}>{text}</span>)}
                    </div>
                ) : null}
            </DrawerSection>
            <DrawerSection iconClass="fas fa-car" title="航送" titleColorClass="text-orange-600" iconColorClass="text-orange-500">
                {carriageBody}
            </DrawerSection>
            <DrawerSection iconClass="fas fa-info-circle" title="情報" titleColorClass="text-yellow-600" iconColorClass="text-yellow-500">
                {info ? <div className="text-gray-800 text-xs"><BlockLines value={info} /></div> : null}
            </DrawerSection>
            <DrawerSection iconClass="fas fa-ship" title="船舶" titleColorClass="text-purple-600" iconColorClass="text-purple-500">
                {shipName ? <ul className="text-gray-800 text-xs"><BlockLines value={shipName} prefix="・" /></ul> : null}
            </DrawerSection>
            <DrawerSection iconClass="fas fa-link" title="リンク" titleColorClass="text-indigo-600" iconColorClass="text-indigo-500">
                {url ? <a href={url} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>運行スケジュール - {getLinkHostname(url)}</a> : null}
            </DrawerSection>
            {detailPagePath && (
                <div className="text-right">
                    <a href={detailPagePath} className={LINK_CLASS}>航路の詳細ページ ›</a>
                </div>
            )}
            <div id="drawer-ship-image" className="mt-2">
                {shipImage ? <ShipImageView image={shipImage} /> : null}
            </div>
        </>
    );
}

export function PortDrawerBody({ properties, googleMapsUrl, routes = [], destinations = [], portPagePath = null, placeName, guide, actions }: {
    properties: PortProperties;
    googleMapsUrl: string;
    routes?: PortDrawerRoute[];
    destinations?: PortDrawerPlace[];
    portPagePath?: string | null;
    placeName?: string;
    guide?: string;
    actions: Pick<DrawerActions, 'openRoute'>;
}) {
    return (
        <>
            <DrawerSection iconClass="fas fa-circle-info" title="乗り場案内" titleColorClass="text-teal-600" iconColorClass="text-teal-500">
                {guide ? <div className="text-gray-800 text-xs">{guide}</div> : null}
            </DrawerSection>
            <DrawerSection iconClass="fas fa-ship" title="発着航路" titleColorClass="text-blue-600" iconColorClass="text-blue-500">
                {routes.length > 0 ? (
                    <div className="min-w-0 flex-1">
                        {routes.map(({ routeId, sourceId, routeName }) => (
                            <button
                                key={`${sourceId}:${routeId}`}
                                type="button"
                                className={`${ROUTE_ACTION_CLASS} block w-full`}
                                data-drawer-action="open-route"
                                data-route-id={routeId}
                                data-source-id={sourceId}
                                onClick={() => actions.openRoute(routeId, sourceId)}
                            >{routeName}</button>
                        ))}
                    </div>
                ) : null}
            </DrawerSection>
            <DrawerSection iconClass="fas fa-location-dot" title="行き先" titleColorClass="text-red-600" iconColorClass="text-red-500">
                {destinations.length > 0 ? (
                    <div className="text-gray-800 text-xs">
                        {destinations.map(({ placeId, name, href }, index) => [
                            index > 0 ? '・' : null,
                            href ? <a key={placeId} href={href} className={LINK_CLASS}>{name}</a> : <span key={placeId}>{name}</span>,
                        ])}
                    </div>
                ) : null}
            </DrawerSection>
            <DrawerSection iconClass="fas fa-map-marked-alt" title="地図" titleColorClass="text-green-600" iconColorClass="text-green-500">
                <a href={googleMapsUrl} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>Googleマップで開く</a>
            </DrawerSection>
            <DrawerSection iconClass="fas fa-info-circle" title="情報" titleColorClass="text-yellow-600" iconColorClass="text-yellow-500">
                {properties.info ? <div className="text-gray-800 text-xs"><BlockLines value={properties.info} /></div> : null}
            </DrawerSection>
            {portPagePath && (
                <div className="text-right">
                    <a href={portPagePath} className={LINK_CLASS}>{placeName ? `${placeName}の航路・乗り場` : '港のページ'} ›</a>
                </div>
            )}
        </>
    );
}

const WATER_LABELS: Record<string, string> = { sea: '海', lake: '湖', river: '川' };

/** 周遊船のドロワーから乗り場（港のドロワー）へ移るリンク */
function CruisePortSection({ portName, actions }: { portName: string | null; actions: Pick<DrawerActions, 'showCruisePort'> }) {
    return (
        <DrawerSection iconClass="fas fa-anchor" title="乗り場" titleColorClass="text-green-600" iconColorClass="text-green-500">
            {portName ? (
                <button type="button" className={ROUTE_ACTION_CLASS} data-drawer-action="show-cruise-port" onClick={() => actions.showCruisePort()}>{portName}</button>
            ) : null}
        </DrawerSection>
    );
}

/** 同じ乗り場の観光周遊船の一覧（2 件以上のとき） */
export function CruiseListDrawerBody({ cruises, portName, actions }: {
    cruises: CruiseProperties[];
    portName: string | null;
    actions: Pick<DrawerActions, 'showCruise' | 'showCruisePort'>;
}) {
    // 同じ名前の周遊船（川平湾グラスボートなど）は事業者名を添えて区別する
    const hasSameName = (name: string) => cruises.filter((cruise) => cruise.cruiseName === name).length > 1;
    return (
        <>
            <DrawerSection iconClass="fas fa-ship" title="周遊船" titleColorClass="text-blue-600" iconColorClass="text-blue-500">
                <div className="min-w-0 flex-1">
                    {cruises.map(({ cruiseId, cruiseName, businessName }) => (
                        <button
                            key={cruiseId}
                            type="button"
                            className={`${ROUTE_ACTION_CLASS} block w-full`}
                            data-drawer-action="show-cruise"
                            data-cruise-id={cruiseId}
                            onClick={() => actions.showCruise(cruiseId)}
                        >{hasSameName(cruiseName) ? `${cruiseName}（${businessName}）` : cruiseName}</button>
                    ))}
                </div>
            </DrawerSection>
            <CruisePortSection portName={portName} actions={actions} />
        </>
    );
}

/** 観光周遊船（コースは複数ありうる） */
export function CruiseDrawerBody({ properties, details = {}, cruiseCount = 1, portName = null, actions }: {
    properties: CruiseProperties;
    details?: CruiseDetails;
    cruiseCount?: number;
    portName?: string | null;
    actions: Pick<DrawerActions, 'showCruiseList' | 'showCruisePort'>;
}) {
    const courses = details.courses ?? [];
    // コースが 1 つで名前が周遊船と同じなら、タイトルと重なるのでコース名は出さない
    const hideCourseName = courses.length === 1 && courses[0].name === properties.cruiseName;
    return (
        <>
            {cruiseCount > 1 && (
                <button type="button" className={`${LINK_CLASS} mb-2 block`} data-drawer-action="show-cruise-list" onClick={() => actions.showCruiseList()}>‹ この乗り場の周遊船（{cruiseCount}件）</button>
            )}
            {details.water && (
                <div className="mb-3">
                    <span className="inline-block rounded-full border border-red-500 bg-red-50 px-2.5 py-0.5 text-xs text-slate-800">観光周遊船・{WATER_LABELS[details.water] ?? details.water}</span>
                </div>
            )}
            <DrawerSection iconClass="fas fa-route" title="コース" titleColorClass="text-blue-600" iconColorClass="text-blue-500">
                {courses.length > 0 ? (
                    <div className="min-w-0 flex-1 text-gray-800 text-xs">
                        {courses.map((course, index) => (
                            <div key={index} className={index > 0 ? 'mt-2' : ''}>
                                {!hideCourseName && <div className="font-semibold">{course.name}</div>}
                                {[course.durationInfo, course.fare].some(Boolean) && (
                                    <div>{[course.durationInfo, course.fare].filter(Boolean).join('／')}</div>
                                )}
                                {course.season && <div className="text-slate-600">運航：{course.season}</div>}
                                {course.spots && course.spots.length > 0 && <div className="text-slate-600">見どころ：{course.spots.join('・')}</div>}
                            </div>
                        ))}
                    </div>
                ) : null}
            </DrawerSection>
            <DrawerSection iconClass="fas fa-calendar-days" title="運航期間" titleColorClass="text-red-600" iconColorClass="text-red-500">
                {details.season ? <div className="text-gray-800 text-xs">{details.season}</div> : null}
            </DrawerSection>
            <DrawerSection iconClass="fas fa-info-circle" title="情報" titleColorClass="text-yellow-600" iconColorClass="text-yellow-500">
                {details.info ? <div className="text-gray-800 text-xs"><BlockLines value={details.info} /></div> : null}
            </DrawerSection>
            <DrawerSection iconClass="fas fa-ship" title="船舶" titleColorClass="text-purple-600" iconColorClass="text-purple-500">
                {details.shipName ? <ul className="text-gray-800 text-xs"><BlockLines value={details.shipName} prefix="・" /></ul> : null}
            </DrawerSection>
            <DrawerSection iconClass="fas fa-link" title="リンク" titleColorClass="text-indigo-600" iconColorClass="text-indigo-500">
                {details.url ? <a href={details.url} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>公式サイト - {getLinkHostname(details.url)}</a> : null}
            </DrawerSection>
            <CruisePortSection portName={portName} actions={actions} />
        </>
    );
}

/** 国コードを日本語の国名にする */
function getCountryName(code: string): string {
    try {
        return new Intl.DisplayNames(['ja'], { type: 'region' }).of(code) ?? code;
    } catch {
        return code;
    }
}

/** 行き先の一覧。行のどこを押しても、その空港を選び直す */
function AirDestinationList({ destinations, actions }: { destinations: AirDestination[]; actions: Pick<DrawerActions, 'selectAirport'> }) {
    return (
        <ul>
            {destinations.map(({ airport, airlines, unverified }) => (
                <li key={airport.id} className="border-b border-slate-100 last:border-b-0">
                    <button
                        type="button"
                        className="flex w-full cursor-pointer items-center gap-3 rounded px-1 py-2 text-left transition-colors hover:bg-slate-100"
                        data-drawer-action="select-airport"
                        data-airport-id={airport.id}
                        onClick={() => actions.selectAirport(airport.id)}
                    >
                        <span className="min-w-0 flex-1">
                            <span className="block text-sm font-semibold leading-snug text-slate-800">
                                {getAirportName(airport)}
                                {unverified && <span className="ml-1.5 inline-block rounded border border-slate-400 bg-slate-50 px-1 text-[10px] font-normal leading-4 whitespace-nowrap text-slate-600">未確認</span>}
                            </span>
                            {airlines.length > 0 && (
                                <span className="mt-0.5 block text-xs leading-snug text-slate-500">
                                    {airlines.map(({ name, seasonal }) => (seasonal ? `${name}（季節運航）` : name)).join('・')}
                                </span>
                            )}
                        </span>
                        {airport.iata && <span className="shrink-0 text-xs font-semibold tracking-wide text-slate-500">{airport.iata}</span>}
                    </button>
                </li>
            ))}
        </ul>
    );
}

const AIR_ROUTE_TABS = [{ kind: 'domestic', label: '国内線' }, { kind: 'international', label: '国際線' }] as const;

/** 空港と、そこから飛ぶ定期旅客路線の行き先。国内線・国際線の切り替えは、地図の線の凡例を兼ねる */
export function AirportDrawerBody({ status, destinations, updated, actions }: {
    status: 'loading' | 'ready' | 'error';
    destinations: AirDestinations | null;
    updated: string | null;
    actions: Pick<DrawerActions, 'selectAirport'>;
}) {
    const [selected, setSelected] = useState<keyof AirDestinations | null>(null);
    if (status === 'error') {
        return <p className="text-xs text-gray-800" role="status">路線を読み込めませんでした。時間をおいて、もう一度空港を選んでください。</p>;
    }
    if (status === 'loading' || !destinations) {
        return <p className="text-xs text-slate-500" role="status">路線を読み込んでいます…</p>;
    }
    const current = selected ?? (destinations.domestic.length > 0 ? 'domestic' : 'international');
    const month = updated && /^(\d{4})-(\d{2})/.exec(updated);
    return (
        <>
            <div className="sticky top-0 z-10 flex border-b border-slate-200 bg-white">
                {AIR_ROUTE_TABS.map(({ kind, label }) => (
                    <button
                        key={kind}
                        type="button"
                        aria-pressed={kind === current}
                        disabled={destinations[kind].length === 0}
                        className={`flex flex-1 items-center justify-center gap-2 border-b-2 py-2 text-sm transition-colors ${kind === current ? 'font-bold text-slate-800' : 'cursor-pointer text-slate-500 hover:text-slate-800 disabled:cursor-default disabled:text-slate-400'}`}
                        style={{ borderColor: kind === current ? AIR_ROUTE_COLORS[kind] : 'transparent' }}
                        onClick={(event) => {
                            setSelected(kind);
                            // 下まで送ったあとに切り替えても、一覧の先頭から見せる
                            const scroller = event.currentTarget.closest('#detail-drawer-content');
                            if (scroller) scroller.scrollTop = 0;
                        }}
                    >
                        <span className="h-1 w-5 shrink-0 rounded-full" style={{ background: AIR_ROUTE_COLORS[kind] }} aria-hidden="true"></span>
                        {label}（{destinations[kind].length}）
                    </button>
                ))}
            </div>
            {current === 'domestic'
                ? <AirDestinationList destinations={destinations.domestic} actions={actions} />
                : groupByCountry(destinations.international).map(({ country, destinations: items }) => (
                    <section key={country}>
                        <h3 className="rounded bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-600">{getCountryName(country)}（{items.length}）</h3>
                        <AirDestinationList destinations={items} actions={actions} />
                    </section>
                ))}
            <p className="text-[10px] leading-tight text-slate-500">
                {month ? `${month[1]}年${Number(month[2])}月時点。` : null}
                Wikipedia などをもとにした定期旅客便の一覧です。運休・廃止されていることがあるため、航空会社の案内をご確認ください。
            </p>
        </>
    );
}

export function CoordinateDrawerBody({ lat, lng, address = '取得中...' }: { lat: string; lng: string; address?: string }) {
    return (
        <>
            <div className="mb-3 pb-2 border-b border-slate-200 flex items-center">
                <h3 className="flex items-center justify-between text-xs font-semibold text-blue-600 w-24 min-w-24 text-center mr-2">
                    <Icon className="fas fa-location-dot fa-fw mr-1 text-blue-500" /><span className="mx-auto">住所</span>
                </h3>
                <span id="reverse-geocode-address" className="block text-xs text-gray-800 mt-1">{address}</span>
            </div>
            <div className="mb-3 pb-2 border-b border-slate-200 flex items-center">
                <h3 className="flex items-center justify-between text-xs font-semibold text-green-600 w-24 min-w-24 text-center mr-2">
                    <Icon className="fas fa-map-location-dot fa-fw mr-1 text-green-500" /><span className="mx-auto">リンク</span>
                </h3>
                <a href={`https://maps.google.com/?q=${lat},${lng}`} target="_blank" rel="noopener noreferrer" className="text-gray-800 underline text-xs hover:text-gray-900 transition-all">ここをGoogleマップで開く</a>
            </div>
        </>
    );
}

export function DrawerBodyView({ body, actions }: { body: DrawerBodyModel; actions: DrawerActions }) {
    if (body.kind === 'route') {
        return <SeaRouteDrawerBody properties={body.properties} details={body.details} sourceId={body.sourceId} shipImage={body.shipImage} actions={actions} />;
    }
    if (body.kind === 'port') {
        return (
            <PortDrawerBody
                properties={body.properties}
                googleMapsUrl={body.googleMapsUrl}
                routes={body.routes}
                destinations={body.destinations}
                portPagePath={body.portPagePath}
                placeName={body.placeName}
                guide={body.guide}
                actions={actions}
            />
        );
    }
    if (body.kind === 'cruise') {
        return <CruiseDrawerBody properties={body.properties} details={body.details} cruiseCount={body.cruiseCount} portName={body.portName} actions={actions} />;
    }
    if (body.kind === 'cruiseList') {
        return <CruiseListDrawerBody cruises={body.cruises} portName={body.portName} actions={actions} />;
    }
    if (body.kind === 'airport') {
        // 別の空港を選んだら、国内線・国際線の切り替えを最初に戻す
        return <AirportDrawerBody key={body.airport.id} status={body.status} destinations={body.destinations} updated={body.updated} actions={actions} />;
    }
    return <CoordinateDrawerBody lat={body.lat} lng={body.lng} address={body.address} />;
}
