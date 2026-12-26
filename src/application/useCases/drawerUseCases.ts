/**
 * 詳細ドロワーのユースケース
 * - 地図上の航路・港湾・座標の選択
 * - 共有URLからの復元
 * - 背景クリックで閉じる
 */
import {
    buildPortGoogleMapsUrl,
    fillRouteNames,
    formatCoordinate,
    getPortName,
    splitBusinessName,
} from '../../domain/seaRoute';
import type { CruiseDetails, CruiseProperties, PortCollection, PortProperties, RouteDetails, RouteProperties } from '../../domain/seaRoute';
import { buildDestinations, getAirportName } from '../../domain/airRoute';
import type { ShareContext } from '../../domain/shareContext';
import type {
    AirRouteMapPort,
    AirRouteRepository,
    AnalyticsPort,
    CruiseClickEvent,
    CruiseDetailsRepository,
    GeocodingService,
    ImageSearchPort,
    LngLat,
    MapCameraPort,
    MarkerPort,
    NavigationPort,
    NearbyRoute,
    PortClickEvent,
    PortRepository,
    RouteClickEvent,
    RouteDetailsRepository,
    RouteMapPort,
} from '../ports';
import type { DrawerBody, DrawerViewModel, ShowDrawerOptions } from '../viewModels/drawerViewModel';
import { buildPortDrawerInfo } from '../portDrawerInfo';
import { restoreDrawerFromUrl } from './shareUseCases';

export interface DrawerUseCaseDeps {
    routeDetails: RouteDetailsRepository;
    imageSearch: ImageSearchPort;
    analytics: AnalyticsPort;
    geocoding: Pick<GeocodingService, 'reverseGeocode'>;
    routeMap: Pick<RouteMapPort, 'focusSharedRoute' | 'removeRouteHighlight'>;
    camera: Pick<MapCameraPort, 'flyTo'>;
    marker: MarkerPort;
    ports: PortRepository;
    cruiseDetails: CruiseDetailsRepository;
    airRoutes: AirRouteRepository;
    airRouteMap: AirRouteMapPort;
    navigation: NavigationPort;
    drawerViewModel: Pick<DrawerViewModel, 'getState' | 'setContext' | 'show' | 'hide' | 'updateBody'>;
}

/** 名前が一致する乗り場のうち、指定座標に最も近いもの（同名の乗り場が各地にあるため） */
function findNearestPortByName(portData: PortCollection | null, name: string, lat: number, lng: number) {
    const candidates = portData?.features.filter(f => (f.properties.Name || f.properties.portName) === name) ?? [];
    const distance = (feature: (typeof candidates)[number]): number => {
        const coordinates = feature.geometry?.coordinates;
        if (!Array.isArray(coordinates)) return Infinity;
        const [x, y] = coordinates as number[];
        return (x - lng) ** 2 + (y - lat) ** 2;
    };
    return candidates.reduce<(typeof candidates)[number] | undefined>(
        (best, feature) => (!best || distance(feature) < distance(best) ? feature : best),
        undefined,
    );
}

/** 行き先の空港へ移動するときのズーム（まわりの空港と弧の向きが見える広さ） */
const AIRPORT_ZOOM = 5;

export function createDrawerUseCases(deps: DrawerUseCaseDeps) {
    const {
        routeDetails,
        imageSearch,
        analytics,
        geocoding,
        routeMap,
        camera,
        marker,
        ports,
        cruiseDetails,
        airRoutes,
        airRouteMap,
        navigation,
        drawerViewModel,
    } = deps;

    // 読み込み中に別のものが選ばれたら、古い結果は表示しない（選ぶたびに番号を進め、読み込み後に見比べる）
    let latestSelection = 0;
    function beginSelection(): () => boolean {
        const selection = ++latestSelection;
        // 弧は空港を選んでいる間だけ出す
        airRouteMap.clearRoutes();
        return () => selection === latestSelection;
    }

    /** 航路・港湾ドロワー表示時は長押しピンを消す */
    function showDrawerWithPinClear(body: DrawerBody, title: string, subtitle?: string, options?: ShowDrawerOptions): void {
        marker.clearPin();
        drawerViewModel.show({ body, title, subtitle }, options);
    }

    /** 航路に登録された Wikipedia 記事の画像を表示中の航路ドロワーへ反映する */
    async function loadShipImage(body: DrawerBody, details: RouteDetails): Promise<void> {
        try {
            const image = await imageSearch.findRouteImage(details.wikipedia);
            if (image) {
                drawerViewModel.updateBody(body, { shipImage: image });
            }
        } catch {
            // 失敗時は何も表示しない
        }
    }

    function showRoute(tileProperties: RouteProperties, details: RouteDetails, sourceId: string, nearbyRoutes?: NearbyRoute[], options?: ShowDrawerOptions): void {
        const properties = fillRouteNames(tileProperties, details);
        const businessNameParts = splitBusinessName(properties.businessName);
        const body: DrawerBody = {
            kind: 'route',
            properties,
            details,
            sourceId,
            shipImage: null,
            ...(nearbyRoutes && nearbyRoutes.length > 1 ? { nearbyRoutes } : {}),
        };
        showDrawerWithPinClear(body, businessNameParts.primary, businessNameParts.secondary, options);
        void loadShipImage(body, details);
    }

    /** 港データ（起動時に読み込み済み・キャッシュ）。取れなければ null */
    async function loadPortData(): Promise<PortCollection | null> {
        try {
            return await ports.getPorts();
        } catch {
            return null;
        }
    }

    /**
     * 港ドロワーを表示する。発着航路などは portData から portId で引く
     * （MapLibre のクリック時 properties は入れ子が文字列化されるため使わない）
     */
    function showPort(properties: PortProperties, portName: string, portData: PortCollection | null, options?: ShowDrawerOptions): void {
        const portId = typeof properties.portId === 'string' ? properties.portId : undefined;
        const body: DrawerBody = {
            kind: 'port',
            properties,
            googleMapsUrl: buildPortGoogleMapsUrl(portName),
            ...buildPortDrawerInfo(portId, portData),
        };
        showDrawerWithPinClear(body, portName, '港湾情報', options);
    }

    // 直近の地図タップ（「近くの航路」一覧で切り替えるときに位置・候補を引き継ぐ）
    let lastRouteClick: RouteClickEvent | null = null;

    /** 地図上の航路クリック */
    async function selectRoute(event: RouteClickEvent): Promise<void> {
        lastRouteClick = event;
        await openClickedRoute(event);
        analytics.trackEvent('marker_click', 'map', event.properties.businessName);
    }

    /** 「近くの航路」一覧で航路を切り替える */
    async function selectNearbyRoute(routeId: string | number, sourceId: string): Promise<boolean> {
        const event = lastRouteClick;
        const target = event?.nearbyRoutes?.find(route =>
            route.sourceId === sourceId && String(route.properties.routeId) === String(routeId));
        if (!event || !target) return false;
        await openClickedRoute({ ...event, properties: target.properties, sourceId: target.sourceId }, { keepHeight: true });
        analytics.trackEvent('nearby_route_select', 'map', target.properties.businessName);
        return true;
    }

    async function openClickedRoute(event: RouteClickEvent, options?: ShowDrawerOptions): Promise<void> {
        const { properties, sourceId } = event;
        const isLatest = beginSelection();
        const [details, nearbyRoutes] = await Promise.all([
            routeDetails.loadRouteDetails(properties.routeId, sourceId),
            event.nearbyRoutes && fillNearbyRouteNames(event.nearbyRoutes),
        ]);
        if (!isLatest()) return;

        drawerViewModel.setContext({
            type: 'route',
            routeId: properties.routeId as string | number,
            sourceId,
            lat: event.lngLat?.lat,
            lng: event.lngLat?.lng,
            zoom: event.zoom,
        });
        showRoute(properties, details, sourceId, nearbyRoutes, options);
    }

    /** 「近くの航路」の一覧に出す名前を、タイルになければ詳細 JSON で補う */
    function fillNearbyRouteNames(routes: NearbyRoute[]): Promise<NearbyRoute[]> {
        return Promise.all(routes.map(async (route) => (
            route.properties.routeName
                ? route
                : { ...route, properties: fillRouteNames(route.properties, await routeDetails.loadRouteDetails(route.properties.routeId, route.sourceId)) }
        )));
    }

    /**
     * 点（港・周遊船）の乗り場を港データから引く。広域のタイルは座標が粗く名前もないので、あれば港データのほうを使う
     */
    function findPort(portData: PortCollection | null, tile: PortProperties, tileCoordinates: LngLat): { properties: PortProperties; name: string; context: ShareContext } {
        const feature = tile.portId ? portData?.features.find(({ properties }) => properties.portId === tile.portId) : undefined;
        const properties = feature?.properties ?? tile;
        const [lng, lat] = (feature?.geometry?.coordinates as LngLat | undefined) ?? tileCoordinates;
        const hasName = Boolean(properties.Name || properties.portName);
        return {
            properties,
            name: hasName ? getPortName(properties) : '港',
            // 共有 URL は港を名前で引くので、名前がなければ座標だけを共有する
            context: hasName ? { type: 'port', lat, lng, name: getPortName(properties) } : { type: 'coord', lat, lng },
        };
    }

    /** 地図上の港湾クリック */
    async function selectPort(event: PortClickEvent): Promise<void> {
        const isLatest = beginSelection();
        const portData = await loadPortData();
        if (!isLatest()) return;
        const { properties, name, context } = findPort(portData, event.properties, event.coordinates);
        drawerViewModel.setContext(context);
        showPort(properties, name, portData);
    }

    // 直近に押した観光周遊船のピン（一覧と詳細の行き来・乗り場の表示で使う）
    let lastCruiseClick: {
        cruises: Array<{ properties: CruiseProperties; details: CruiseDetails }>;
        port: PortProperties;
        portName: string;
        portData: PortCollection | null;
    } | null = null;

    /** 地図上の観光周遊船クリック。その乗り場の周遊船が 1 件なら詳細、2 件以上なら一覧を開く */
    async function selectCruise(event: CruiseClickEvent): Promise<void> {
        const isLatest = beginSelection();
        const [portData, loaded] = await Promise.all([
            loadPortData(),
            Promise.all(event.cruiseIds.map(async (cruiseId) => ({ cruiseId, details: await cruiseDetails.loadCruise(cruiseId) }))),
        ]);
        if (!isLatest()) return;
        const { properties: port, name: portName, context } = findPort(portData, { portId: event.portId, portName: event.portName }, event.coordinates);
        // 読めなかった周遊船は出さない
        const cruises = loaded.flatMap(({ cruiseId, details }) => (details ? [{
            properties: {
                cruiseId,
                businessName: details.businessName ?? '',
                cruiseName: details.cruiseName ?? '',
                portId: event.portId,
                color: details.color,
            },
            details,
        }] : []));
        lastCruiseClick = { cruises, port, portName, portData };
        // 共有 URL は乗り場を指す（周遊船そのものの共有は未対応）
        drawerViewModel.setContext(context);
        if (cruises.length === 0) {
            showPort(port, portName, portData);
        } else if (cruises.length === 1) {
            openCruise(cruises[0].properties.cruiseId);
        } else {
            openCruiseList();
            analytics.trackEvent('cruise_list_click', 'map', portName);
        }
    }

    /** 同じ乗り場の周遊船の一覧 */
    function openCruiseList(options?: ShowDrawerOptions): void {
        if (!lastCruiseClick) return;
        const { cruises, portName } = lastCruiseClick;
        showDrawerWithPinClear(
            { kind: 'cruiseList', cruises: cruises.map(({ properties }) => properties), portName },
            portName,
            `観光周遊船 ${cruises.length}件`,
            options,
        );
    }

    /** 周遊船の詳細 */
    function openCruise(cruiseId: string, options?: ShowDrawerOptions): void {
        const cruise = lastCruiseClick?.cruises.find(({ properties }) => properties.cruiseId === cruiseId);
        if (!lastCruiseClick || !cruise) return;
        const { properties, details } = cruise;
        showDrawerWithPinClear({
            kind: 'cruise',
            properties,
            details,
            cruiseCount: lastCruiseClick.cruises.length,
            portName: lastCruiseClick.portName,
        }, properties.cruiseName, properties.businessName, options);
        analytics.trackEvent('cruise_click', 'map', properties.cruiseName);
    }

    // 以下はドロワーの中での移動。同じ乗り場のままで地図が動かないので、ドロワーの高さを保つ
    const showCruiseList = (): void => openCruiseList({ keepHeight: true });
    const showCruise = (cruiseId: string): void => openCruise(cruiseId, { keepHeight: true });

    /** 周遊船のドロワーから乗り場の情報を開く */
    function showCruisePort(): void {
        if (!lastCruiseClick) return;
        const { port, portName, portData } = lastCruiseClick;
        showPort(port, portName, portData, { keepHeight: true });
    }

    /** 空港を選び、路線を読めたら弧と行き先を出す */
    async function selectAirport(airportId: string, { move = false } = {}): Promise<void> {
        const isLatest = beginSelection();
        const airports = await airRoutes.getAirports().catch(() => null);
        const airport = airports?.get(airportId);
        if (!airports || !airport || !isLatest()) return;

        const [lng, lat] = airport.coordinates;
        routeMap.removeRouteHighlight();
        // 空港そのものの共有は未対応なので、座標を共有する
        drawerViewModel.setContext({ type: 'coord', lat, lng });
        const body: DrawerBody = { kind: 'airport', airport, status: 'loading', destinations: null, updated: null };
        const codes = [airport.iata, airport.icao].filter(Boolean).join(' / ');
        showDrawerWithPinClear(body, getAirportName(airport), codes || '空港');
        if (move) camera.flyTo({ center: airport.coordinates, zoom: AIRPORT_ZOOM, duration: 1000 });
        analytics.trackEvent('airport_click', 'map', getAirportName(airport));

        try {
            const [routes, updated] = await Promise.all([airRoutes.getRoutes(), airRoutes.getUpdated()]);
            if (!isLatest()) return;
            const destinations = buildDestinations(airportId, routes, airports);
            drawerViewModel.updateBody(body, { status: 'ready', destinations, updated });
            airRouteMap.showRoutes(airport.coordinates, {
                domestic: destinations.domestic.map((d) => d.airport.coordinates),
                international: destinations.international.map((d) => d.airport.coordinates),
            });
        } catch {
            if (isLatest()) drawerViewModel.updateBody(body, { status: 'error' });
        }
    }

    /** ドロワーの行き先から、その空港へ移動して選び直す */
    const selectDestinationAirport = (airportId: string): Promise<void> => selectAirport(airportId, { move: true });

    /** 空港のドロワーを出していれば閉じる（レイヤーを切ったとき） */
    function closeAirport(): void {
        const { content, drawer } = drawerViewModel.getState();
        if (drawer.isOpen && content?.body.kind === 'airport') close();
    }

    /** 右クリック・長押し地点の座標ドロワー */
    function openCoordinate(latValue: number | string, lngValue: number | string): void {
        const { lat, lng } = formatCoordinate(latValue, lngValue);
        beginSelection();

        marker.clearPin();
        marker.showPin([parseFloat(lng), parseFloat(lat)]);

        drawerViewModel.setContext({ type: 'coord', lat: parseFloat(lat), lng: parseFloat(lng) });

        const body: DrawerBody = { kind: 'coord', lat, lng, address: '取得中...' };
        drawerViewModel.show({ body, title: `${lat}, ${lng}`, subtitle: '座標情報' });

        void geocoding.reverseGeocode(lat, lng).then((address) => {
            drawerViewModel.updateBody(body, { address });
        });
    }

    /** ドロワーを閉じ、地図の強調とピンを消す（閉じるボタン・何もない場所のクリック） */
    function close(): void {
        beginSelection();
        drawerViewModel.hide();
        routeMap.removeRouteHighlight();
        marker.clearPin();
    }

    /**
     * 航路へ移動・強調して詳細ドロワーを開く（共有URLの復元と検索欄の航路候補で使う）
     * 航路が見つからなければ false（途中で別のものが選ばれたら、開かずに true）
     */
    async function openRoute(routeId: string, sourceId: string, lat?: number, lng?: number, zoom?: number): Promise<boolean> {
        const normalizedRouteId = isNaN(Number(routeId)) ? routeId : Number(routeId);
        const isLatest = beginSelection();
        const matchingFeatures = await routeMap.focusSharedRoute({
            routeId: normalizedRouteId,
            sourceId,
            lat,
            lng,
            zoom,
        });

        const feature = matchingFeatures[0];
        if (!feature) return false;

        const details = await routeDetails.loadRouteDetails(normalizedRouteId, sourceId);
        if (!isLatest()) return true;
        drawerViewModel.setContext({
            type: 'route',
            routeId,
            sourceId,
            lat: !isNaN(lat as number) ? lat : undefined,
            lng: !isNaN(lng as number) ? lng : undefined,
            zoom: !isNaN(zoom as number) ? zoom : undefined,
        });
        showRoute(feature.properties, details, sourceId);
        return true;
    }

    /** URLクエリから航路/港湾/座標のドロワーを復元する */
    async function restoreFromUrl(): Promise<void> {
        await restoreDrawerFromUrl({
            route: openRoute,
            port: async (lat: number, lng: number, name: string) => {
                camera.flyTo({ center: [lng, lat], zoom: 12, duration: 1000 });
                const isLatest = beginSelection();
                const portData = await loadPortData();
                if (!isLatest()) return true;
                const feature = findNearestPortByName(portData, name, lat, lng);
                const properties: PortProperties = feature?.properties ?? { Name: name };
                drawerViewModel.setContext({ type: 'port', lat, lng, name });
                showPort(properties, name, portData);
                return true;
            },
            coord: async (lat: number, lng: number) => {
                camera.flyTo({ center: [lng, lat], zoom: 14, duration: 1000 });
                openCoordinate(lat, lng);
                return true;
            },
        }, navigation);
    }

    return {
        selectRoute,
        selectNearbyRoute,
        selectPort,
        selectCruise,
        showCruise,
        showCruiseList,
        showCruisePort,
        selectAirport,
        selectDestinationAirport,
        closeAirport,
        openCoordinate,
        close,
        openRoute,
        restoreFromUrl,
    };
}

export type DrawerUseCases = ReturnType<typeof createDrawerUseCases>;
