import { describe, expect, it, vi } from 'vitest';
import { createDrawerUseCases } from '../../../src/application/useCases/drawerUseCases';
import type { Airport, AirRoute } from '../../../src/domain/airRoute';
import type { CruiseDetails } from '../../../src/domain/seaRoute';
import { createDrawerViewModel } from '../../../src/application/viewModels/drawerViewModel';

const AIRPORTS: Record<'CTS' | 'HND', Airport> = {
    CTS: { id: 'CTS', iata: 'CTS', icao: 'RJCC', name: 'New Chitose Airport', nameJa: '新千歳空港', country: 'JP', routeCount: 1, coordinates: [141.7, 42.8] },
    HND: { id: 'HND', iata: 'HND', icao: 'RJTT', name: 'Haneda Airport', nameJa: '東京国際空港', country: 'JP', routeCount: 1, coordinates: [139.8, 35.5] },
};

function createDeps(search = '') {
    const viewModel = createDrawerViewModel();
    const show = vi.spyOn(viewModel, 'show');
    const hide = vi.spyOn(viewModel, 'hide');
    return {
        viewModel,
        show,
        hide,
        deps: {
            routeDetails: { loadRouteDetails: vi.fn(async () => ({ shipName: '第一船', wikipedia: [{ title: '第一船', url: 'https://ja.wikipedia.org/wiki/x' }] })) },
            imageSearch: { findRouteImage: vi.fn(async () => ({ src: 'https://example.com/a.jpg', title: '第一船' })) },
            analytics: { trackEvent: vi.fn() },
            geocoding: { reverseGeocode: vi.fn(async () => '東京都 千代田区') },
            routeMap: {
                focusSharedRoute: vi.fn(async () => [{
                    type: 'Feature' as const,
                    properties: { routeId: 42, businessName: '船社（支社）' },
                    geometry: null,
                }]),
                removeRouteHighlight: vi.fn(),
            },
            camera: { flyTo: vi.fn() },
            marker: { showPin: vi.fn(), clearPin: vi.fn() },
            ports: { getPorts: vi.fn(async () => ({ type: 'FeatureCollection' as const, features: [] })) },
            cruiseDetails: { loadCruise: vi.fn(async (): Promise<CruiseDetails | null> => null) },
            airRoutes: {
                getAirports: vi.fn(async () => new Map([AIRPORTS.CTS, AIRPORTS.HND].map((airport) => [airport.id, airport]))),
                getRoutes: vi.fn(async (): Promise<AirRoute[]> => [{ from: 'HND', to: 'CTS', airlines: [], source: 'wikipedia' }]),
                getUpdated: vi.fn(async () => '2026-12-24'),
            },
            airRouteMap: { showRoutes: vi.fn(), clearRoutes: vi.fn() },
            navigation: {
                getSearch: () => search,
                getPathname: () => '/index.html',
                getHref: () => `https://searoute.info/index.html${search}`,
                replaceState: vi.fn(),
            },
            drawerViewModel: viewModel,
        },
    };
}

describe('drawerUseCases', () => {
    it('航路クリックで詳細を読み込み、ドロワー表示・解析送信・船画像反映を行う', async () => {
        const { deps, viewModel, show } = createDeps();
        const useCases = createDrawerUseCases(deps);

        await useCases.selectRoute({
            properties: { routeId: 7, businessName: '船社（支社）' },
            sourceId: 'geojson_sea_route',
            lngLat: { lat: 34, lng: 135 },
            zoom: 9,
        });
        await vi.waitFor(() => expect(viewModel.getState().content?.body).toMatchObject({ shipImage: { title: '第一船' } }));

        expect(deps.routeDetails.loadRouteDetails).toHaveBeenCalledWith(7, 'geojson_sea_route');
        expect(viewModel.getState().context).toEqual({
            type: 'route', routeId: 7, sourceId: 'geojson_sea_route', lat: 34, lng: 135, zoom: 9,
        });
        expect(show).toHaveBeenCalledWith({ body: expect.objectContaining({ kind: 'route' }), title: '船社', subtitle: '支社' }, undefined);
        expect(deps.marker.clearPin).toHaveBeenCalled();
        expect(deps.analytics.trackEvent).toHaveBeenCalledWith('marker_click', 'map', '船社（支社）');
        expect(deps.imageSearch.findRouteImage).toHaveBeenCalledWith([{ title: '第一船', url: 'https://ja.wikipedia.org/wiki/x' }]);
    });

    it('港湾クリックで Google マップ検索URL付きのドロワーを表示する（旧データは航路なし）', async () => {
        const { deps, viewModel, show } = createDeps();

        await createDrawerUseCases(deps).selectPort({ properties: { Name: '神戸' }, coordinates: [135.18, 34.68] });

        expect(viewModel.getState().context).toEqual({ type: 'port', lat: 34.68, lng: 135.18, name: '神戸' });
        expect(show).toHaveBeenCalledWith({
            body: {
                kind: 'port',
                properties: { Name: '神戸' },
                googleMapsUrl: `https://www.google.com/maps/search/${encodeURIComponent('神戸港')}`,
                routes: [],
                destinations: [],
                portPagePath: null,
                placeName: undefined,
                guide: undefined,
            },
            title: '神戸',
            subtitle: '港湾情報',
        }, undefined);
    });

    it('港湾クリックでは読み込み済み portData から portId で発着航路・行き先を引く', async () => {
        const { deps, show } = createDeps();
        deps.ports.getPorts = vi.fn(async () => ({
            type: 'FeatureCollection' as const,
            places: { wakkanai: { name: '稚内', hasPage: true }, rishiri: { name: '利尻島' } },
            features: [{
                type: 'Feature' as const,
                properties: {
                    portId: 'JP01001', portName: '稚内', placeId: 'wakkanai', guide: 'フェリーターミナル',
                    routes: [{ routeId: '10101', layer: 'seaRoute', routeName: '稚内～利尻', dests: ['rishiri'] }],
                },
                geometry: null,
            }],
        }));

        // MapLibre のクリック時 properties は入れ子が文字列化されるので、routes は使わない
        await createDrawerUseCases(deps).selectPort({ properties: { portId: 'JP01001', portName: '稚内', routes: '[]' }, coordinates: [141.68, 45.41] });

        expect(show).toHaveBeenCalledWith({ body: expect.objectContaining({
            kind: 'port',
            routes: [{ routeId: '10101', sourceId: 'geojson_sea_route', routeName: '稚内～利尻' }],
            destinations: [{ placeId: 'rishiri', name: '利尻島', href: null }],
            portPagePath: '/port/wakkanai/',
            placeName: '稚内',
            guide: 'フェリーターミナル',
        }), title: '稚内', subtitle: '港湾情報' }, undefined);
    });

    it('座標ドロワーはピンを立てて住所を非同期で反映する', async () => {
        const { deps, viewModel } = createDeps();

        createDrawerUseCases(deps).openCoordinate(35.6812345, 139.7671234);

        expect(deps.marker.showPin).toHaveBeenCalledWith([139.76712, 35.68123]);
        expect(viewModel.getState().context).toEqual({ type: 'coord', lat: 35.68123, lng: 139.76712 });
        expect(viewModel.getState().content).toMatchObject({ title: '35.68123, 139.76712', subtitle: '座標情報' });
        await vi.waitFor(() => expect(viewModel.getState().content?.body).toMatchObject({ address: '東京都 千代田区' }));
    });

    it('close でドロワーを閉じ、強調表示とピンを消す', () => {
        const { deps, hide } = createDeps();

        createDrawerUseCases(deps).close();

        expect(hide).toHaveBeenCalled();
        expect(deps.routeMap.removeRouteHighlight).toHaveBeenCalled();
        expect(deps.marker.clearPin).toHaveBeenCalled();
    });

    it('航路の読み込み中に港を押すか閉じたら、遅れて届いた航路で上書きしない', async () => {
        for (const next of ['port', 'close'] as const) {
            const { deps, viewModel } = createDeps();
            let finish: (details: object) => void = () => {};
            deps.routeDetails.loadRouteDetails = vi.fn(() => new Promise<never>((resolve) => { finish = resolve as typeof finish; }));
            const useCases = createDrawerUseCases(deps);

            const route = useCases.selectRoute({ properties: { routeId: 7, businessName: '船社' }, sourceId: 'geojson_sea_route', zoom: 9 });
            if (next === 'port') await useCases.selectPort({ properties: { Name: '神戸' }, coordinates: [135.18, 34.68] });
            else useCases.close();
            finish({});
            await route;

            if (next === 'port') expect(viewModel.getState().content).toMatchObject({ title: '神戸' });
            else expect(viewModel.getState().content).toBeNull();
        }
    });

    it('共有URLの航路を復元し、成功したらクエリを消す', async () => {
        const { deps, viewModel } = createDeps('?share=route&routeId=42&sourceId=geojson_sea_route');

        await createDrawerUseCases(deps).restoreFromUrl();

        expect(deps.routeMap.focusSharedRoute).toHaveBeenCalledWith({
            routeId: 42, sourceId: 'geojson_sea_route', lat: undefined, lng: undefined, zoom: undefined,
        });
        expect(deps.routeDetails.loadRouteDetails).toHaveBeenCalledWith(42, 'geojson_sea_route');
        expect(viewModel.getState().context).toEqual({
            type: 'route', routeId: '42', sourceId: 'geojson_sea_route', lat: undefined, lng: undefined, zoom: undefined,
        });
        expect(deps.navigation.replaceState).toHaveBeenCalledWith('/index.html');
    });

    it('共有URLの港は、同じ名前の乗り場のうち共有座標に最も近いものの航路を出す', async () => {
        const { deps, show } = createDeps(`?share=port&lat=33.55&lng=129.86&name=${encodeURIComponent('松島')}`);
        const pier = (portId: string, lng: number, lat: number, routeName: string) => ({
            type: 'Feature' as const,
            properties: { portId, portName: '松島', routes: [{ routeId: portId, layer: 'seaRoute', routeName, dests: [] }] },
            geometry: { type: 'Point', coordinates: [lng, lat] },
        });
        deps.ports.getPorts = vi.fn(async () => ({
            type: 'FeatureCollection' as const,
            features: [pier('JP04022', 141.06, 38.37, '宮城の遊覧船'), pier('JP41013', 129.86, 33.55, '呼子～松島')],
        }));

        await createDrawerUseCases(deps).restoreFromUrl();

        expect(show).toHaveBeenCalledWith({ body: expect.objectContaining({
            routes: [{ routeId: 'JP41013', sourceId: 'geojson_sea_route', routeName: '呼子～松島' }],
        }), title: '松島', subtitle: '港湾情報' }, undefined);
    });

    it('共有URLの航路が見つからなければクエリを残す', async () => {
        const { deps } = createDeps('?share=route&routeId=42&sourceId=geojson_sea_route');
        deps.routeMap.focusSharedRoute.mockResolvedValue([]);

        await createDrawerUseCases(deps).restoreFromUrl();

        expect(deps.routeDetails.loadRouteDetails).not.toHaveBeenCalled();
        expect(deps.navigation.replaceState).not.toHaveBeenCalled();
    });

    it('openRoute は航路へ移動して詳細ドロワーを開き、URL は変えない', async () => {
        const { deps, viewModel, show } = createDeps();

        const opened = await createDrawerUseCases(deps).openRoute('42', 'geojson_sea_route');

        expect(opened).toBe(true);
        expect(deps.routeMap.focusSharedRoute).toHaveBeenCalledWith({
            routeId: 42, sourceId: 'geojson_sea_route', lat: undefined, lng: undefined, zoom: undefined,
        });
        expect(viewModel.getState().context).toMatchObject({ type: 'route', routeId: '42', sourceId: 'geojson_sea_route' });
        expect(show).toHaveBeenCalledWith({ body: expect.objectContaining({ kind: 'route' }), title: '船社', subtitle: '支社' }, undefined);
        expect(deps.navigation.replaceState).not.toHaveBeenCalled();
    });

    it('openRoute は航路が見つからなければ false を返しドロワーを開かない', async () => {
        const { deps, show } = createDeps();
        deps.routeMap.focusSharedRoute.mockResolvedValue([]);

        expect(await createDrawerUseCases(deps).openRoute('42', 'geojson_sea_route')).toBe(false);
        expect(show).not.toHaveBeenCalled();
    });

    it('近くの航路の候補をドロワー本文に渡し、一覧から切り替えても位置と候補を引き継ぐ', async () => {
        const { deps, viewModel, show } = createDeps();
        const useCases = createDrawerUseCases(deps);
        const nearbyRoutes = [
            { properties: { routeId: 7, businessName: 'A汽船' }, sourceId: 'geojson_sea_route' },
            { properties: { routeId: 8, businessName: 'B汽船' }, sourceId: 'geojson_sea_route' },
        ];

        await useCases.selectRoute({
            properties: nearbyRoutes[0].properties,
            sourceId: 'geojson_sea_route',
            lngLat: { lat: 34, lng: 135 },
            zoom: 9,
            nearbyRoutes,
        });
        expect(viewModel.getState().content?.body).toMatchObject({ kind: 'route', nearbyRoutes });
        expect(show.mock.lastCall?.[1]).toBeUndefined();

        await expect(useCases.selectNearbyRoute('8', 'geojson_sea_route')).resolves.toBe(true);

        expect(deps.routeDetails.loadRouteDetails).toHaveBeenLastCalledWith(8, 'geojson_sea_route');
        expect(viewModel.getState().context).toEqual({
            type: 'route', routeId: 8, sourceId: 'geojson_sea_route', lat: 34, lng: 135, zoom: 9,
        });
        expect(viewModel.getState().content).toMatchObject({
            title: 'B汽船',
            body: { properties: { routeId: 8 }, nearbyRoutes },
        });
        // 地図は動かないので、ドロワーの高さを保つ
        expect(show.mock.lastCall?.[1]).toEqual({ keepHeight: true });
    });

    it('候補に無い航路への切り替えは何もしない', async () => {
        const { deps } = createDeps();
        const useCases = createDrawerUseCases(deps);

        await expect(useCases.selectNearbyRoute(99, 'geojson_sea_route')).resolves.toBe(false);
        expect(deps.routeDetails.loadRouteDetails).not.toHaveBeenCalled();
    });

    it('候補が1つだけならドロワー本文に候補を持たせない', async () => {
        const { deps, viewModel, show } = createDeps();

        await createDrawerUseCases(deps).selectRoute({
            properties: { routeId: 7, businessName: 'A汽船' },
            sourceId: 'geojson_sea_route',
            zoom: 9,
            nearbyRoutes: [{ properties: { routeId: 7, businessName: 'A汽船' }, sourceId: 'geojson_sea_route' }],
        });

        expect(viewModel.getState().content?.body).not.toHaveProperty('nearbyRoutes');
    });

    describe('航路名のないタイル（広域）', () => {
        const named = (routeId: unknown) => ({ businessName: `船社${String(routeId)}`, routeName: `航路${String(routeId)}` });

        it('航路名を詳細 JSON で補う。近くの航路の一覧も同じ', async () => {
            const { deps, viewModel } = createDeps();
            deps.routeDetails.loadRouteDetails = vi.fn(async (routeId: unknown) => named(routeId)) as never;
            await createDrawerUseCases(deps).selectRoute({
                properties: { routeId: 7, businessName: 'タイルの船社' },
                sourceId: 'geojson_sea_route',
                zoom: 5,
                nearbyRoutes: [
                    { properties: { routeId: 7, businessName: 'タイルの船社' }, sourceId: 'geojson_sea_route' },
                    { properties: { routeId: 8 }, sourceId: 'geojson_sea_route' },
                ],
            });

            expect(viewModel.getState().content).toMatchObject({
                title: 'タイルの船社',
                body: {
                    properties: { businessName: 'タイルの船社', routeName: '航路7' },
                    nearbyRoutes: [{ properties: { routeId: 7, routeName: '航路7' } }, { properties: { routeId: 8, businessName: '船社8', routeName: '航路8' } }],
                },
            });
        });

        it('航路名のあるタイルなら、近くの航路の詳細は読みに行かない', async () => {
            const { deps } = createDeps();
            const nearbyRoutes = [7, 8].map((routeId) => ({ properties: { routeId, ...named(routeId) }, sourceId: 'geojson_sea_route' }));
            await createDrawerUseCases(deps).selectRoute({ properties: nearbyRoutes[0].properties, sourceId: 'geojson_sea_route', zoom: 9, nearbyRoutes });
            expect(deps.routeDetails.loadRouteDetails).toHaveBeenCalledTimes(1);
        });
    });

    describe('港', () => {
        const tileEvent = { properties: { portId: 'JP13001' }, coordinates: [139.8, 35.7] as [number, number] };

        it('名前・位置・発着航路は、粗いタイルではなく港データから取る', async () => {
            const { deps, viewModel } = createDeps();
            deps.ports.getPorts.mockResolvedValue({
                type: 'FeatureCollection',
                features: [{ type: 'Feature', properties: { portId: 'JP13001', portName: '日本橋' }, geometry: { type: 'Point', coordinates: [139.77, 35.68] } }],
            } as never);
            await createDrawerUseCases(deps).selectPort(tileEvent);
            expect(viewModel.getState().content).toMatchObject({ title: '日本橋', body: { kind: 'port' } });
            expect(viewModel.getState().context).toEqual({ type: 'port', lat: 35.68, lng: 139.77, name: '日本橋' });
        });

        it('港データが読めなければ、タイルの名前と位置で開く。名前もなければ座標だけを共有する', async () => {
            const { deps, viewModel } = createDeps();
            deps.ports.getPorts.mockRejectedValue(new Error('offline'));
            const useCases = createDrawerUseCases(deps);
            await useCases.selectPort({ ...tileEvent, properties: { portId: 'JP13001', portName: '日本橋' } });
            expect(viewModel.getState().context).toEqual({ type: 'port', lat: 35.7, lng: 139.8, name: '日本橋' });
            await useCases.selectPort(tileEvent);
            expect(viewModel.getState().content).toMatchObject({ title: '港' });
            expect(viewModel.getState().context).toEqual({ type: 'coord', lat: 35.7, lng: 139.8 });
        });
    });

    describe('観光周遊船', () => {
        const click = (...cruiseIds: string[]) => ({ portId: 'JP13001', portName: '日本橋', cruiseIds, coordinates: [139.8, 35.7] as [number, number] });
        const setup = () => {
            const { deps, viewModel, show } = createDeps();
            deps.cruiseDetails.loadCruise.mockImplementation(async (...args: unknown[]) => (
                args[0] === '読めない' ? null : { businessName: `船社${String(args[0])}`, cruiseName: `周遊船${String(args[0])}`, portId: 'JP13001', season: '通年' }
            ));
            deps.ports.getPorts.mockResolvedValue({
                type: 'FeatureCollection',
                features: [{ type: 'Feature', properties: { portId: 'JP13001', portName: '日本橋' }, geometry: { type: 'Point', coordinates: [139.77, 35.68] } }],
            } as never);
            return { deps, viewModel, show, useCases: createDrawerUseCases(deps) };
        };

        it('乗り場に 1 件だけなら、その詳細を開く', async () => {
            const { useCases, viewModel } = setup();
            await useCases.selectCruise(click('1'));

            expect(viewModel.getState().content).toMatchObject({
                title: '周遊船1', subtitle: '船社1', body: { kind: 'cruise', cruiseCount: 1, portName: '日本橋', details: { season: '通年' } },
            });
            // 前に開いた航路ではなく、乗り場を共有する
            expect(viewModel.getState().context).toEqual({ type: 'port', lat: 35.68, lng: 139.77, name: '日本橋' });
        });

        it('2 件以上なら一覧を開き、ドロワーの高さを保って詳細・一覧・乗り場の情報へ移れる', async () => {
            const { useCases, viewModel, show } = setup();
            await useCases.selectCruise(click('1', '2'));
            expect(viewModel.getState().content).toMatchObject({ title: '日本橋', subtitle: '観光周遊船 2件', body: { kind: 'cruiseList' } });

            useCases.showCruise('2');
            expect(viewModel.getState().content).toMatchObject({ title: '周遊船2', body: { kind: 'cruise', cruiseCount: 2 } });

            useCases.showCruiseList();
            expect(viewModel.getState().content?.body).toMatchObject({ kind: 'cruiseList' });

            useCases.showCruisePort();
            expect(viewModel.getState().content).toMatchObject({ title: '日本橋', subtitle: '港湾情報', body: { kind: 'port' } });
            // 地図から開いた最初の 1 回だけ、通常の高さで開く
            expect(show.mock.calls.map((args) => args[1])).toEqual([undefined, { keepHeight: true }, { keepHeight: true }, { keepHeight: true }]);
        });

        it('読めなかった周遊船は除き、1 件も読めなければ乗り場の情報を開く', async () => {
            const { useCases, viewModel } = setup();
            await useCases.selectCruise(click('1', '読めない'));
            expect(viewModel.getState().content).toMatchObject({ title: '周遊船1', body: { kind: 'cruise', cruiseCount: 1 } });
            await useCases.selectCruise(click('読めない'));
            expect(viewModel.getState().content).toMatchObject({ title: '日本橋', body: { kind: 'port' } });
        });

        it('読み込み中に別の点を選んだら、後から選んだほうだけを出す', async () => {
            const { deps, useCases, viewModel, show } = setup();
            let finish: (details: CruiseDetails) => void = () => {};
            deps.cruiseDetails.loadCruise.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
            const slow = useCases.selectCruise(click('1'));
            await useCases.selectPort({ properties: { portId: 'JP13001' }, coordinates: [139.8, 35.7] });
            finish({ cruiseName: '遅い周遊船' });
            await slow;
            expect(show).toHaveBeenCalledTimes(1);
            expect(viewModel.getState().content?.body).toMatchObject({ kind: 'port' });
        });
    });
});

describe('空港', () => {
    it('空港を選ぶとドロワーを開き、路線を読めたら弧と行き先を出す', async () => {
        const { deps, viewModel, show } = createDeps();
        await createDrawerUseCases(deps).selectAirport('CTS');

        expect(show).toHaveBeenCalledWith({ body: expect.objectContaining({ kind: 'airport', status: 'loading' }), title: '新千歳空港', subtitle: 'CTS / RJCC' }, undefined);
        expect(viewModel.getState().content?.body).toMatchObject({
            kind: 'airport', status: 'ready', updated: '2026-12-24', destinations: { domestic: [{ airport: { id: 'HND' } }], international: [] },
        });
        expect(viewModel.getState().context).toEqual({ type: 'coord', lat: 42.8, lng: 141.7 });
        expect(deps.airRouteMap.showRoutes).toHaveBeenCalledWith([141.7, 42.8], { domestic: [[139.8, 35.5]], international: [] });
        expect(deps.camera.flyTo).not.toHaveBeenCalled();
    });

    it('ドロワーの行き先から選ぶと、その空港へ移動する', async () => {
        const { deps } = createDeps();
        await createDrawerUseCases(deps).selectDestinationAirport('HND');
        expect(deps.camera.flyTo).toHaveBeenCalledWith(expect.objectContaining({ center: [139.8, 35.5] }));
        expect(deps.airRouteMap.showRoutes).toHaveBeenCalledWith([139.8, 35.5], { domestic: [[141.7, 42.8]], international: [] });
    });

    it('路線を読めなければ知らせ、もう一度選ぶと読み直す', async () => {
        const { deps, viewModel } = createDeps();
        deps.airRoutes.getRoutes.mockRejectedValueOnce(new Error('offline'));
        const useCases = createDrawerUseCases(deps);
        await useCases.selectAirport('CTS');
        expect(viewModel.getState().content?.body).toMatchObject({ kind: 'airport', status: 'error' });
        expect(deps.airRouteMap.showRoutes).not.toHaveBeenCalled();
        await useCases.selectAirport('CTS');
        expect(viewModel.getState().content?.body).toMatchObject({ status: 'ready' });
    });

    it('読み込み中に閉じたら、弧を描かない', async () => {
        const { deps } = createDeps();
        let finish: (routes: AirRoute[]) => void = () => {};
        deps.airRoutes.getRoutes.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
        const useCases = createDrawerUseCases(deps);
        const selecting = useCases.selectAirport('CTS');
        await vi.waitFor(() => expect(deps.airRoutes.getRoutes).toHaveBeenCalled());
        useCases.close();
        finish([{ from: 'HND', to: 'CTS', airlines: [], source: 'wikipedia' }]);
        await selecting;
        expect(deps.airRouteMap.showRoutes).not.toHaveBeenCalled();
        expect(deps.airRouteMap.clearRoutes).toHaveBeenCalled();
    });

    it('別のものを選んだら弧を消す', async () => {
        const { deps } = createDeps();
        const useCases = createDrawerUseCases(deps);
        await useCases.selectAirport('CTS');
        deps.airRouteMap.clearRoutes.mockClear();
        await useCases.selectPort({ properties: { Name: '神戸' }, coordinates: [135.18, 34.68] });
        expect(deps.airRouteMap.clearRoutes).toHaveBeenCalled();
    });

    it('レイヤーを切ったら、空港のドロワーだけを閉じる', async () => {
        const { deps, hide } = createDeps();
        const useCases = createDrawerUseCases(deps);
        await useCases.selectPort({ properties: { Name: '神戸' }, coordinates: [135.18, 34.68] });
        useCases.closeAirport();
        expect(hide).not.toHaveBeenCalled();
        await useCases.selectAirport('CTS');
        useCases.closeAirport();
        expect(hide).toHaveBeenCalledTimes(1);
    });
});
