// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDrawerViewModel } from '../../../src/application/viewModels/drawerViewModel';
import { DetailDrawer } from '../../../src/presentation/map/DetailDrawer';
import { createDetailDrawerController } from '../../../src/presentation/map/detailDrawerController';
import { PortDrawerBody, SeaRouteDrawerBody } from '../../../src/presentation/map/DrawerBody';

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

function createActions() {
    return {
        zoomToRoute: vi.fn(),
        zoomToRouteSection: vi.fn(),
        openRoute: vi.fn(),
        selectNearbyRoute: vi.fn(),
        showCruise: vi.fn(),
        showCruiseList: vi.fn(),
        showCruisePort: vi.fn(),
        selectAirport: vi.fn(),
        close: vi.fn(),
    };
}

function createWindowStub(innerWidth = 1024, innerHeight = 800) {
    const frames: Array<() => void> = [];
    const target = new EventTarget();
    return {
        frames,
        innerWidth,
        innerHeight,
        addEventListener: vi.fn(target.addEventListener.bind(target)),
        removeEventListener: vi.fn(target.removeEventListener.bind(target)),
        dispatch: (type: string) => target.dispatchEvent(new Event(type)),
        requestAnimationFrame: vi.fn((callback: () => void) => { frames.push(callback); return frames.length; }),
    };
}

function createElements() {
    const drawer = document.createElement('div');
    drawer.className = 'max-h-[30vh] md:-translate-x-full';
    const content = document.createElement('div');
    const grip = document.createElement('div');
    drawer.append(grip, content);
    document.body.append(drawer);
    return { drawer, content, grip };
}

describe('detailDrawerController', () => {
    it('ウィンドウ・ドロワー・グリップのイベントを登録し、破棄で解除する', () => {
        const elements = createElements();
        const windowRef = createWindowStub();
        const drawerAdd = vi.spyOn(elements.drawer, 'addEventListener');
        const gripAdd = vi.spyOn(elements.grip, 'addEventListener');

        const controller = createDetailDrawerController(elements, { windowRef: windowRef as unknown as Window });
        expect(drawerAdd).toHaveBeenCalledWith('touchstart', expect.any(Function), { passive: false });
        expect(gripAdd).toHaveBeenCalledWith('touchstart', expect.any(Function), { passive: false });
        expect(windowRef.addEventListener).toHaveBeenCalledWith('mousedown', expect.any(Function), true);

        controller.dispose();
        expect(windowRef.removeEventListener).toHaveBeenCalledWith('mousedown', expect.any(Function), true);
    });

    it('PCで再表示すると閉位置を描画してから開き、古い非表示タイマーを取り消す', () => {
        vi.useFakeTimers();
        const elements = createElements();
        elements.drawer.classList.add('hidden');
        const windowRef = createWindowStub(1024);
        const rect = vi.spyOn(elements.drawer, 'getBoundingClientRect');
        const controller = createDetailDrawerController(elements, { windowRef: windowRef as unknown as Window });

        controller.show();
        expect(elements.drawer.classList.contains('hidden')).toBe(false);
        expect(elements.drawer.classList.contains('md:-translate-x-full')).toBe(true);
        expect(rect).toHaveBeenCalledOnce();
        windowRef.frames.shift()?.();
        expect(elements.drawer.classList.contains('md:-translate-x-full')).toBe(false);

        controller.hide();
        controller.show();
        windowRef.frames.shift()?.();
        vi.advanceTimersByTime(300);
        expect(elements.drawer.classList.contains('hidden')).toBe(false);
        controller.dispose();
    });

    it('表示中の画面幅変更でPC・モバイル用レイアウトを切り替える', () => {
        const elements = createElements();
        Object.assign(elements.drawer.style, { transition: 'max-height 0.3s', maxHeight: '30dvh', height: '30dvh', padding: '0', overflowY: 'hidden' });
        elements.content.style.paddingLeft = '1rem';
        const windowRef = createWindowStub(1024);
        const controller = createDetailDrawerController(elements, { windowRef: windowRef as unknown as Window });
        controller.show();

        windowRef.dispatch('resize');
        expect(elements.drawer.classList.contains('max-h-[30vh]')).toBe(false);
        expect(elements.drawer.style.maxHeight).toBe('');
        expect(elements.drawer.style.padding).toBe('');
        expect(elements.content.style.paddingLeft).toBe('');

        windowRef.innerWidth = 767;
        windowRef.dispatch('resize');
        expect(elements.drawer.classList.contains('max-h-[30vh]')).toBe(true);
        expect(elements.drawer.style.padding).toBe('0px');
        expect(elements.content.style.paddingLeft).toBe('1rem');
        expect(elements.content.style.paddingBottom).toBe('0.5rem');
        controller.dispose();
    });

    it('ドロワーの中での移動（keepHeight）では広げた高さを保ち、本文を先頭へ戻す', () => {
        const elements = createElements();
        const windowRef = createWindowStub(390, 800);
        const controller = createDetailDrawerController(elements, { windowRef: windowRef as unknown as Window });
        // 閉じているときは keepHeight でも通常どおり開く
        controller.show({ keepHeight: true });
        windowRef.frames.shift()?.();
        expect(elements.drawer.style.height).toContain('30dvh');

        Object.assign(elements.drawer.style, { height: '640px', maxHeight: '640px' });
        elements.content.style.overflowY = 'auto';
        elements.content.scrollTop = 120;
        controller.show({ keepHeight: true });
        expect(windowRef.frames).toHaveLength(0);
        expect(elements.drawer.style.height).toBe('640px');
        expect(elements.content.style.overflowY).toBe('auto');
        expect(elements.content.scrollTop).toBe(0);

        // 地図から開き直したときは 30% に戻す
        controller.show();
        windowRef.frames.shift()?.();
        expect(elements.drawer.style.height).toContain('30dvh');
        controller.dispose();
    });

    it('モバイルで80%に広げているときだけ、30%へ戻す（shrinkToMid）', () => {
        const elements = createElements();
        const windowRef = createWindowStub(390, 800);
        const controller = createDetailDrawerController(elements, { windowRef: windowRef as unknown as Window });
        const setHeight = (height: number) => {
            elements.drawer.style.height = `${height}px`;
            Object.defineProperty(elements.drawer, 'offsetHeight', { value: height, configurable: true });
        };
        controller.show();
        windowRef.frames.shift()?.();

        setHeight(640);
        controller.shrinkToMid();
        expect(elements.drawer.style.height).toContain('30dvh');

        setHeight(72);
        controller.shrinkToMid();
        expect(elements.drawer.style.height).toBe('72px');
        controller.dispose();
    });

    it('PCで開いたまま中身を替えるときはスライドインをやり直さない', () => {
        const elements = createElements();
        const windowRef = createWindowStub(1024);
        const controller = createDetailDrawerController(elements, { windowRef: windowRef as unknown as Window });
        controller.show();
        windowRef.frames.shift()?.();
        controller.show();
        expect(windowRef.frames).toHaveLength(0);
        expect(elements.drawer.classList.contains('md:-translate-x-full')).toBe(false);
        controller.dispose();
    });

    it('モバイルでドロワー外を押すと最小化する', () => {
        const elements = createElements();
        const widthSpy = vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(390);
        const controller = createDetailDrawerController(elements);
        fireEvent.mouseDown(document.body);
        expect(elements.drawer.style.height).toBe('');
        controller.show();
        elements.drawer.style.height = '';
        fireEvent.mouseDown(elements.drawer);
        expect(elements.drawer.style.height).toBe('');
        fireEvent.mouseDown(document.body);
        expect(elements.drawer.style.height).toBe('calc(72px + env(safe-area-inset-bottom))');
        controller.dispose();
        widthSpy.mockRestore();
    });

    it('一度も表示していないドロワーは画面幅変更でレイアウトを変えない', () => {
        const elements = createElements();
        const windowRef = createWindowStub(390);
        const controller = createDetailDrawerController(elements, { windowRef: windowRef as unknown as Window });
        windowRef.dispatch('resize');
        expect(elements.drawer.getAttribute('style')).toBeNull();
        controller.hide();
        windowRef.dispatch('resize');
        expect(elements.drawer.style.height).toBe('0px');
        controller.dispose();
    });

    it('リンク上からの下方向スワイプでもドロワーを下げる', () => {
        const elements = createElements();
        Object.defineProperty(elements.drawer, 'offsetHeight', { value: 240, configurable: true });
        const link = document.createElement('a');
        elements.content.append(link);
        const windowRef = createWindowStub(390, 800);
        const controller = createDetailDrawerController(elements, {
            windowRef: windowRef as unknown as Window,
            getComputedStyleImpl: () => ({ getPropertyValue: () => '0' }),
        });

        const touchEvent = (type: string, clientY: number) => {
            const event = new Event(type, { bubbles: true, cancelable: true });
            Object.defineProperty(event, 'touches', { value: [{ clientY }] });
            link.dispatchEvent(event);
            return event;
        };
        touchEvent('touchstart', 300);
        const move = touchEvent('touchmove', 350);
        expect(move.defaultPrevented).toBe(true);
        expect(elements.drawer.style.height).toBe('190px');
        controller.dispose();
    });

    it('ヘッダーのボタンをタップしただけではドロワーの高さを変えない', () => {
        const elements = createElements();
        Object.defineProperty(elements.drawer, 'offsetHeight', { value: 240, configurable: true });
        const button = document.createElement('button');
        elements.drawer.insertBefore(button, elements.content);
        const windowRef = createWindowStub(390, 800);
        const controller = createDetailDrawerController(elements, {
            windowRef: windowRef as unknown as Window,
            getComputedStyleImpl: () => ({ getPropertyValue: () => '0' }),
        });
        controller.show();
        const before = { className: elements.drawer.className, style: elements.drawer.getAttribute('style') };

        const touchEvent = (type: string, clientY: number) => {
            const event = new Event(type, { bubbles: true, cancelable: true });
            Object.defineProperty(event, 'touches', { value: type === 'touchend' ? [] : [{ clientX: 100, clientY }] });
            button.dispatchEvent(event);
            return event;
        };
        touchEvent('touchstart', 300);
        expect(touchEvent('touchmove', 303).defaultPrevented).toBe(false);
        touchEvent('touchend', 303);

        expect({ className: elements.drawer.className, style: elements.drawer.getAttribute('style') }).toEqual(before);
        controller.dispose();
    });

    it('近くの航路の一覧の上ではドロワーをドラッグしない', () => {
        const elements = createElements();
        Object.defineProperty(elements.drawer, 'offsetHeight', { value: 240, configurable: true });
        const menu = document.createElement('div');
        menu.setAttribute('data-drawer-nodrag', '');
        const item = document.createElement('button');
        menu.append(item);
        elements.drawer.insertBefore(menu, elements.content);
        const windowRef = createWindowStub(390, 800);
        const controller = createDetailDrawerController(elements, {
            windowRef: windowRef as unknown as Window,
            getComputedStyleImpl: () => ({ getPropertyValue: () => '0' }),
        });

        const touchEvent = (type: string, clientY: number) => {
            const event = new Event(type, { bubbles: true, cancelable: true });
            Object.defineProperty(event, 'touches', { value: [{ clientX: 100, clientY }] });
            item.dispatchEvent(event);
            return event;
        };
        touchEvent('touchstart', 300);
        expect(touchEvent('touchmove', 350).defaultPrevented).toBe(false);
        expect(elements.drawer.style.height).toBe('');
        controller.dispose();
    });
});

describe('DetailDrawer', () => {
    it('地図の準備前は非表示にし、準備後に表示可能にする', () => {
        const viewModel = createDrawerViewModel();
        const { rerender } = render(<DetailDrawer viewModel={viewModel} actions={createActions()} ready={false} copyShareUrl={vi.fn()} />);
        expect(document.getElementById('detail-drawer')?.style.display).toBe('none');
        rerender(<DetailDrawer viewModel={viewModel} actions={createActions()} ready copyShareUrl={vi.fn()} />);
        expect(document.getElementById('detail-drawer')?.style.display).toBe('');
        expect(document.getElementById('detail-drawer-title')?.textContent).toBe('詳細情報');
    });

    it('showDrawer で本文・タイトル・サブタイトルを描画し、閉じるボタンで閉じる処理を実行する', () => {
        const viewModel = createDrawerViewModel();
        const controller = { show: vi.fn(), hide: vi.fn(), minimize: vi.fn(), dispose: vi.fn() };
        const actions = createActions();
        render(<DetailDrawer viewModel={viewModel} actions={actions} ready copyShareUrl={vi.fn()} createController={() => controller} />);

        act(() => {
            viewModel.show({ body: { kind: 'coord', lat: '35.00000', lng: '136.00000', address: '取得中...' }, title: '35.00000, 136.00000', subtitle: '座標情報' });
        });
        expect(controller.show).toHaveBeenCalledOnce();
        expect(screen.getByText('座標情報').className).toContain('text-slate-500');
        expect(document.getElementById('reverse-geocode-address')?.textContent).toBe('取得中...');
        expect(screen.getByRole('link', { name: 'ここをGoogleマップで開く' }).getAttribute('href')).toBe('https://maps.google.com/?q=35.00000,136.00000');

        fireEvent.click(screen.getByRole('button', { name: '詳細情報を閉じる' }));
        expect(actions.close).toHaveBeenCalledOnce();
        act(() => viewModel.hide());
        expect(controller.hide).toHaveBeenCalledOnce();
    });

    it('近くの航路があれば「他N件」ボタンを出し、一覧から選ぶと切り替えアクションを実行する', () => {
        const viewModel = createDrawerViewModel();
        const actions = createActions();
        render(<DetailDrawer viewModel={viewModel} actions={actions} ready copyShareUrl={vi.fn()} createController={() => ({ show: vi.fn(), hide: vi.fn(), minimize: vi.fn(), dispose: vi.fn() })} />);
        const nearbyRoutes = [
            { properties: { routeId: 1, businessName: 'A汽船', routeName: '本線', color: '#ff0000' }, sourceId: 'geojson_sea_route' },
            { properties: { routeId: 2, businessName: '東海汽船', routeName: '大島航路', color: '#0000ff' }, sourceId: 'geojson_sea_route' },
            { properties: { routeId: 3, businessName: 'C汽船', routeName: '支線', color: '#00ff00' }, sourceId: 'geojson_sea_route' },
        ];

        act(() => {
            viewModel.show({ body: { kind: 'route', properties: nearbyRoutes[0].properties, details: {}, sourceId: 'geojson_sea_route', shipImage: null, nearbyRoutes }, title: 'A汽船' });
        });

        const toggle = screen.getByRole('button', { name: '近くの航路（他2件）' });
        expect(toggle.textContent).toBe('他2件');
        expect(screen.queryByText('近くの航路')).toBeNull();

        fireEvent.click(toggle);
        expect(screen.getByText('近くの航路')).toBeTruthy();
        expect(document.querySelectorAll('[data-drawer-nodrag] li')).toHaveLength(2);
        fireEvent.click(screen.getByText('東海汽船'));
        expect(actions.selectNearbyRoute).toHaveBeenCalledWith('2', 'geojson_sea_route');
        expect(screen.queryByText('近くの航路')).toBeNull();
    });

    it('一覧の外を押すと閉じる', () => {
        const viewModel = createDrawerViewModel();
        render(<DetailDrawer viewModel={viewModel} actions={createActions()} ready copyShareUrl={vi.fn()} createController={() => ({ show: vi.fn(), hide: vi.fn(), minimize: vi.fn(), dispose: vi.fn() })} />);
        const nearbyRoutes = [
            { properties: { routeId: 1, businessName: 'A汽船' }, sourceId: 'geojson_sea_route' },
            { properties: { routeId: 2, businessName: 'B汽船' }, sourceId: 'geojson_sea_route' },
        ];
        act(() => {
            viewModel.show({ body: { kind: 'route', properties: nearbyRoutes[0].properties, details: {}, sourceId: 'geojson_sea_route', shipImage: null, nearbyRoutes }, title: 'A汽船' });
        });
        fireEvent.click(screen.getByRole('button', { name: '近くの航路（他1件）' }));
        expect(screen.getByText('近くの航路')).toBeTruthy();
        fireEvent.pointerDown(document.body);
        expect(screen.queryByText('近くの航路')).toBeNull();
    });

    it('近くの航路が無ければボタンを出さない', () => {
        const viewModel = createDrawerViewModel();
        render(<DetailDrawer viewModel={viewModel} actions={createActions()} ready copyShareUrl={vi.fn()} createController={() => ({ show: vi.fn(), hide: vi.fn(), minimize: vi.fn(), dispose: vi.fn() })} />);
        act(() => {
            viewModel.show({ body: { kind: 'route', properties: { routeId: 1, businessName: 'A汽船' }, details: {}, sourceId: 'geojson_sea_route', shipImage: null }, title: 'A汽船' });
        });
        expect(screen.queryByRole('button', { name: /近くの航路/ })).toBeNull();
    });

    it('共有ボタンでURLをコピーし、アイコンを一時的にチェックへ変える', async () => {
        const copyShareUrl = vi.fn(async (onCopied: () => void) => { onCopied(); });
        render(<DetailDrawer viewModel={createDrawerViewModel()} actions={createActions()} ready copyShareUrl={copyShareUrl} />);
        fireEvent.click(screen.getByRole('button', { name: 'URLをコピーして共有' }));
        await vi.waitFor(() => expect(document.querySelector('#detail-drawer-share-btn i')?.className).toContain('fa-check'));
    });
});

describe('SeaRouteDrawerBody', () => {
    it('航路ズーム操作をデータ属性付きボタンとして描画し、クリックで操作を呼ぶ', () => {
        const actions = createActions();
        render(
            <SeaRouteDrawerBody actions={actions}
                properties={{ routeId: 'route-1', lineId: 'line-2', routeName: '本線', portName1: '出発港', portName2: '到着港', car: '1', bike: '1', bicycle: '0' }}
                details={{ url: 'https://example.com/timetable', shipName: 'A丸, B丸' }}
                sourceId="geojson_sea_route"
            />,
        );

        const routeButton = document.querySelector('[data-drawer-action="zoom-route"]') as HTMLElement;
        const sectionButton = document.querySelector('[data-drawer-action="zoom-route-section"]') as HTMLElement;
        expect(routeButton.dataset).toMatchObject({ routeId: 'route-1', sourceId: 'geojson_sea_route' });
        expect(sectionButton.dataset).toMatchObject({ routeId: 'route-1', lineId: 'line-2', sourceId: 'geojson_sea_route' });
        expect(sectionButton.textContent).toBe('出発港～到着港');
        expect(document.querySelectorAll('.text-left')).toHaveLength(2);
        expect(screen.getByText('運行スケジュール - example.com')).toBeTruthy();
        expect(screen.getByText('・A丸')).toBeTruthy();
        expect(screen.getByText('自動車').parentElement?.textContent).toBe('自動車・バイク');

        fireEvent.click(routeButton);
        fireEvent.click(sectionButton);
        expect(actions.zoomToRoute).toHaveBeenCalledWith('route-1', 'geojson_sea_route');
        expect(actions.zoomToRouteSection).toHaveBeenCalledWith('route-1', 'line-2', 'geojson_sea_route');
    });

    it('区間の港名がなければ（広域のタイル）「選択部分」を出さない', () => {
        render(<SeaRouteDrawerBody actions={createActions()} properties={{ routeId: 10101, lineId: 1, routeName: '本線' }} sourceId="geojson_sea_route" />);
        expect(document.querySelector('[data-drawer-action="zoom-route"]')).toBeTruthy();
        expect(document.querySelector('[data-drawer-action="zoom-route-section"]')).toBeNull();
    });

    it('乗船時間を区間ごとの行で、運航状況をバッジで表示し、情報確認日は出さない', () => {
        render(
            <SeaRouteDrawerBody actions={createActions()}
                properties={{ routeId: 10102, routeName: '本線' }}
                details={{ durationInfo: '稚内～香深 約1時間55分、稚内～鴛泊 約1時間40分', note: 'season', lastChecked: '2026-11-25' }}
                sourceId="geojson_sea_route"
            />,
        );
        expect(screen.getByText('稚内～香深 約1時間55分')).toBeTruthy();
        expect(screen.getByText('稚内～鴛泊 約1時間40分')).toBeTruthy();
        expect(screen.getByText('季節運航')).toBeTruthy();
        expect(document.body.textContent).not.toContain('2026-11-25');
    });

    it('Wikipedia の記事リンクはドロワーに並べない（画像だけ出す）', () => {
        render(
            <SeaRouteDrawerBody actions={createActions()}
                properties={{ routeId: 10101 }}
                details={{ wikipedia: [{ title: 'ハートランドフェリー', url: 'https://ja.wikipedia.org/wiki/A' }] }}
                sourceId="geojson_sea_route"
            />,
        );
        expect(document.querySelector('a[href*="wikipedia.org"]')).toBeNull();
        expect(screen.queryByText('Wikipedia')).toBeNull();
    });

    it('詳細ページのあるレイヤーだけ、表の外・画像の上に右寄せで航路詳細ページへのリンクを出す', () => {
        const { rerender } = render(<SeaRouteDrawerBody actions={createActions()} properties={{ routeId: 10101 }} details={{ url: 'https://example.com/timetable' }} sourceId="geojson_sea_route" />);
        const detailLink = document.querySelector('a[href="/route/10101/"]') as HTMLElement;
        const scheduleLink = screen.getByText('運行スケジュール - example.com');
        expect(detailLink.textContent).toContain('詳細ページ');
        // 表（見出し付きの欄）の外、船の画像の上に右寄せで置く
        expect(detailLink.closest('.border-b')).toBeNull();
        expect(detailLink.closest('.text-right')).toBeTruthy();
        expect(document.querySelector('#drawer-ship-image')?.compareDocumentPosition(detailLink)).toBe(Node.DOCUMENT_POSITION_PRECEDING);
        expect(scheduleLink.closest('.border-b')?.querySelector('h3')?.textContent).toBe('リンク');
        rerender(<SeaRouteDrawerBody actions={createActions()} properties={{ routeId: 900001 }} sourceId="geojson_limited_sea_route" />);
        expect(document.querySelector('a[href^="/route/"]')).toBeNull();
    });

    it('HTML風の文字列を要素化しない', () => {
        render(<SeaRouteDrawerBody actions={createActions()} properties={{ routeName: '<img src=x onerror=alert(1)>' }} />);
        expect(document.querySelector('img')).toBeNull();
        expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeTruthy();
    });

    it('船の画像に作者・ライセンス・画像ページへのリンクを表示する', () => {
        render(
            <SeaRouteDrawerBody actions={createActions()}
                properties={{ routeName: '本線' }}
                shipImage={{
                    src: 'https://upload.wikimedia.org/a.jpg',
                    title: '東海汽船',
                    artist: 'User:Example',
                    license: 'CC BY-SA 3.0',
                    licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
                    filePageUrl: 'https://commons.wikimedia.org/wiki/File:A.jpg',
                }}
            />,
        );
        const credit = document.querySelector('.ship-image-credit') as HTMLElement;
        expect(credit.textContent).toBe('画像: User:Example / CC BY-SA 3.0 (詳細)');
        expect(screen.getByText('CC BY-SA 3.0').getAttribute('href')).toBe('https://creativecommons.org/licenses/by-sa/3.0/');
        expect(screen.getByText('(詳細)').getAttribute('href')).toBe('https://commons.wikimedia.org/wiki/File:A.jpg');
    });

    it('作者・ライセンスが取れなかった画像は画像ページへのリンクだけを表示し、それもなければ表記しない', () => {
        const { rerender } = render(
            <SeaRouteDrawerBody actions={createActions()} properties={{}} shipImage={{ src: 'https://upload.wikimedia.org/a.jpg', title: 'A', filePageUrl: 'https://commons.wikimedia.org/wiki/File:A.jpg' }} />,
        );
        expect(document.querySelector('.ship-image-credit')?.textContent).toBe('画像: 画像の出典');
        rerender(<SeaRouteDrawerBody actions={createActions()} properties={{}} shipImage={{ src: 'https://upload.wikimedia.org/a.jpg', title: 'A' }} />);
        expect(document.querySelector('.ship-image-credit')).toBeNull();
    });
});

describe('PortDrawerBody', () => {
    const GOOGLE = 'https://www.google.com/maps/search/x';

    it('乗り場案内・発着航路・行き先・港ページリンクを表示し、航路を押すと開く', () => {
        const actions = createActions();
        render(
            <PortDrawerBody actions={actions}
                properties={{ portName: '稚内（フェリーターミナル）' }}
                googleMapsUrl={GOOGLE}
                guide="フェリーターミナル"
                routes={[{ routeId: '10101', sourceId: 'geojson_sea_route', routeName: '稚内～利尻' }]}
                destinations={[
                    { placeId: 'rishiri', name: '利尻島', href: '/port/rishiri/' },
                    { placeId: 'korsakov', name: 'コルサコフ', href: null },
                ]}
                portPagePath="/port/wakkanai/"
                placeName="稚内"
            />,
        );
        expect(screen.getByText('フェリーターミナル')).toBeTruthy();
        expect(screen.getByText('利尻島').getAttribute('href')).toBe('/port/rishiri/');
        expect(screen.getByText('コルサコフ').tagName).not.toBe('A');
        const portPageLink = document.querySelector('a[href="/port/wakkanai/"]') as HTMLElement;
        expect(portPageLink.textContent).toContain('稚内の航路・乗り場');
        // 表（見出し付きの欄）の外に右寄せで置く
        expect(portPageLink.closest('.border-b')).toBeNull();
        expect(portPageLink.closest('.text-right')).toBeTruthy();
        expect(document.querySelector(`a[href="${GOOGLE}"]`)).toBeTruthy();

        fireEvent.click(screen.getByText('稚内～利尻'));
        expect(actions.openRoute).toHaveBeenCalledWith('10101', 'geojson_sea_route');
    });

    it('発着航路・行き先・港ページが無ければその欄を出さない', () => {
        render(<PortDrawerBody actions={createActions()} properties={{}} googleMapsUrl={GOOGLE} routes={[]} destinations={[]} portPagePath={null} />);
        expect(screen.queryByText('発着航路')).toBeNull();
        expect(screen.queryByText('行き先')).toBeNull();
        expect(document.querySelector('a[href^="/port/"]')).toBeNull();
        expect(document.querySelector(`a[href="${GOOGLE}"]`)).toBeTruthy();
    });
});
