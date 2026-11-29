/**
 * 検索欄の候補の HTML（MapLibreGeocoder の render オプション）
 * 地名はライブラリ既定と同じピン、航路は船のアイコンにする。名前はエスケープする
 */
import { faShip } from '@fortawesome/free-solid-svg-icons';
import type { GeocoderFeature } from '../../application/ports';
import { getRouteSearchTarget } from '../../application/useCases/placeSearchUseCases';

type SuggestionItem = Pick<GeocoderFeature, 'place_name' | 'place_type' | 'properties'>;

const ICON_COLOR = '#687078';

// ライブラリ既定のピン
const PIN_ICON = `<svg class="maplibregl-ctrl-geocoder--result-icon" viewBox="0 0 24 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M12 0C5.36571 0 0 5.38676 0 12.0471C0 21.0824 12 32 12 32C12 32 24 21.0824 24 12.0471C24 5.38676 18.6343 0 12 0ZM12 16.3496C9.63428 16.3496 7.71429 14.4221 7.71429 12.0471C7.71429 9.67207 9.63428 7.74454 12 7.74454C14.3657 7.74454 16.2857 9.67207 16.2857 12.0471C16.2857 14.4221 14.3657 16.3496 12 16.3496Z" fill="${ICON_COLOR}"/></svg>`;

// サイト内の「航路一覧」と同じ Font Awesome の船
const SHIP_ICON = (() => {
    const [width, height, , , path] = faShip.icon;
    const d = Array.isArray(path) ? path.join(' ') : path;
    return `<svg class="maplibregl-ctrl-geocoder--result-icon" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="${d}" fill="${ICON_COLOR}"/></svg>`;
})();

function escapeHtml(text: unknown): string {
    return String(text ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function renderResult(kind: 'route' | 'place', icon: string, title: string, address: string): string {
    return `<div class="maplibregl-ctrl-geocoder--result" data-kind="${kind}">${icon}<div>`
        + `<div class="maplibregl-ctrl-geocoder--result-title">${escapeHtml(title)}</div>`
        + `<div class="maplibregl-ctrl-geocoder--result-address">${escapeHtml(address)}</div>`
        + '</div></div>';
}

export function renderGeocoderSuggestion(item: SuggestionItem): string {
    if (getRouteSearchTarget(item)) {
        const { routeName, businessName } = item.properties as { routeName?: string; businessName?: string };
        return renderResult('route', SHIP_ICON, routeName ?? item.place_name, businessName ?? '');
    }
    const [title, ...rest] = item.place_name.split(',');
    return renderResult('place', PIN_ICON, title, rest.join(',').trim());
}
