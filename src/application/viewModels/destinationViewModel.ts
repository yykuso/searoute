/**
 * 行き先（日本の地域・海外の国）を選んで、地図をそこへ動かす ViewModel
 * 海外の国の一覧は、選ぶパネルを開いたとき（または一覧ページの「地図で見る」から来たとき）に 1 回だけ読む
 */
import { groupCountriesByRegion, parseOverseasMapCountry } from '../../domain/overseasCountry';
import type { OverseasRegion } from '../../domain/overseasCountry';
import type { LoggerPort, MapCameraPort, NavigationPort, OverseasCountryRepository } from '../ports';

const MOVE_DURATION_MS = 1500;

export interface DestinationState {
    status: 'idle' | 'loading' | 'ready' | 'error';
    regions: OverseasRegion[];
}

type Listener = (state: DestinationState) => void;

export function createDestinationViewModel({ repository, camera, navigation, enableLayer, closeDrawer, logger = console }: {
    repository: OverseasCountryRepository;
    camera: Pick<MapCameraPort, 'fitBounds'>;
    navigation: Pick<NavigationPort, 'getSearch' | 'getPathname' | 'replaceState'>;
    /** 海外の国内航路のレイヤーを表示する（表示済みならすぐ終わる） */
    enableLayer: () => Promise<unknown>;
    closeDrawer: () => void;
    logger?: Pick<LoggerPort, 'warn'>;
}) {
    const listeners = new Set<Listener>();
    let state: DestinationState = { status: 'idle', regions: [] };
    let loading: Promise<void> | null = null;

    function update(next: DestinationState): void {
        state = next;
        listeners.forEach((listener) => listener(state));
    }

    function load(): Promise<void> {
        if (state.status === 'ready') return Promise.resolve();
        loading ??= (async () => {
            update({ status: 'loading', regions: [] });
            try {
                update({ status: 'ready', regions: groupCountriesByRegion(await repository.loadCountries()) });
            } catch (error) {
                logger.warn('海外の国の一覧を読み込めません:', error);
                update({ status: 'error', regions: [] });
            } finally {
                loading = null;
            }
        })();
        return loading;
    }

    /** レイヤーを表示して、その国の航路全体が入る位置へ移動する。国が見つからなければ false */
    async function showCountry(code: string): Promise<boolean> {
        await load();
        const target = state.regions.flatMap(({ countries }) => countries).find(({ country }) => country === code);
        if (!target) return false;
        closeDrawer();
        void enableLayer();
        camera.fitBounds({ bbox: target.bbox, duration: MOVE_DURATION_MS });
        return true;
    }

    return {
        getState: () => state,
        subscribe(listener: Listener): () => boolean {
            listeners.add(listener);
            listener(state);
            return () => listeners.delete(listener);
        },
        load,
        showCountry,
        /** 日本の中の範囲へ移動する */
        showArea(bbox: [number, number, number, number]): void {
            closeDrawer();
            camera.fitBounds({ bbox, duration: MOVE_DURATION_MS });
        },
        /** /?overseas=KR で開かれたら、その国へ移動してクエリを消す */
        async restoreFromUrl(): Promise<void> {
            const country = parseOverseasMapCountry(navigation.getSearch());
            if (country && await showCountry(country)) navigation.replaceState(navigation.getPathname());
        },
    };
}

export type DestinationViewModel = ReturnType<typeof createDestinationViewModel>;
