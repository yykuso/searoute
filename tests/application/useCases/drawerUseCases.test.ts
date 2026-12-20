import { describe, expect, it, vi } from 'vitest';
import { createDrawerUseCases } from '../../../src/application/useCases/drawerUseCases';
import { createDrawerViewModel } from '../../../src/application/viewModels/drawerViewModel';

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

    describe('観光周遊船', () => {
        const cruise = (cruiseId: string) => ({ cruiseId, businessName: `船社${cruiseId}`, cruiseName: `周遊船${cruiseId}`, portId: 'JP13001' });
        const setup = () => {
            const { deps, viewModel, show } = createDeps();
            deps.ports.getPorts.mockResolvedValue({
                type: 'FeatureCollection',
                features: [{ type: 'Feature', properties: { portId: 'JP13001', portName: '日本橋' }, geometry: { type: 'Point', coordinates: [139.77, 35.68] } }],
            } as never);
            return { viewModel, show, useCases: createDrawerUseCases(deps) };
        };

        it('乗り場に 1 件だけなら、その詳細を開く', async () => {
            const { useCases, viewModel } = setup();
            await useCases.selectCruise({ portId: 'JP13001', cruises: [cruise('1')], coordinates: [139.77, 35.68] });

            expect(viewModel.getState().content).toMatchObject({
                title: '周遊船1', subtitle: '船社1', body: { kind: 'cruise', cruiseCount: 1, portName: '日本橋' },
            });
            // 前に開いた航路ではなく、乗り場を共有する
            expect(viewModel.getState().context).toEqual({ type: 'port', lat: 35.68, lng: 139.77, name: '日本橋' });
        });

        it('2 件以上なら一覧を開き、ドロワーの高さを保って詳細・一覧・乗り場の情報へ移れる', async () => {
            const { useCases, viewModel, show } = setup();
            await useCases.selectCruise({ portId: 'JP13001', cruises: [cruise('1'), cruise('2')], coordinates: [139.77, 35.68] });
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
    });
});
