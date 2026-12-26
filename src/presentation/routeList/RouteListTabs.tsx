/**
 * 航路一覧の上のタブ（日本国内・海外国内・国際航路）。名前・絵・並びは地図の「表示する航路」と同じ
 */
import { ROUTE_PAGE_LAYERS } from '../../domain/routePage';
import type { RoutePageLayer } from '../../domain/routePage';
import { getLayerTile } from '../map/layerTiles';

const TABS: RoutePageLayer[] = ['seaRoute', 'seaRoute_overseas', 'seaRoute_international'];

export function RouteListTabs({ current }: { current: RoutePageLayer }) {
    return (
        <nav aria-label="航路の種類" className="route-list-tabs">
            {TABS.map((layer) => {
                const { sourceId, listPath } = ROUTE_PAGE_LAYERS[layer];
                const { label, art } = getLayerTile(sourceId);
                return (
                    <a key={layer} href={listPath.replace(/#.*/, '')} aria-current={layer === current ? 'page' : undefined}>
                        <svg viewBox="0 0 60 60" aria-hidden="true">{art}</svg>
                        {label}
                    </a>
                );
            })}
        </nav>
    );
}
