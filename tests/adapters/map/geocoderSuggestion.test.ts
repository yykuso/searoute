// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { renderGeocoderSuggestion } from '../../../src/adapters/map/geocoderSuggestion';

function parse(html: string): HTMLElement {
    const container = document.createElement('div');
    container.innerHTML = html;
    return container.firstElementChild as HTMLElement;
}

describe('renderGeocoderSuggestion', () => {
    it('航路は船のアイコンで、航路名と事業者名の2行にする', () => {
        const element = parse(renderGeocoderSuggestion({
            place_name: '航路: 東京～大島（東海汽船）',
            place_type: ['route'],
            properties: { routeId: '1', sourceId: 'geojson_sea_route', routeName: '東京～大島', businessName: '東海汽船' },
        }));

        expect(element.dataset.kind).toBe('route');
        expect(element.querySelector('.maplibregl-ctrl-geocoder--result-title')?.textContent).toBe('東京～大島');
        expect(element.querySelector('.maplibregl-ctrl-geocoder--result-address')?.textContent).toBe('東海汽船');
        expect(element.textContent).not.toContain('航路:');
    });

    it('地名はピンのアイコンで、最初の区切りまでを1行目、残りを2行目にする', () => {
        const element = parse(renderGeocoderSuggestion({
            place_name: '千代田区, 東京都, 日本',
            place_type: ['place'],
            properties: {},
        }));

        expect(element.dataset.kind).toBe('place');
        expect(element.querySelector('.maplibregl-ctrl-geocoder--result-title')?.textContent).toBe('千代田区');
        expect(element.querySelector('.maplibregl-ctrl-geocoder--result-address')?.textContent).toBe('東京都, 日本');
    });

    it('名前に含まれる HTML をエスケープする', () => {
        const element = parse(renderGeocoderSuggestion({
            place_name: '<img src=x onerror=alert(1)>, 日本',
            place_type: ['place'],
            properties: {},
        }));

        expect(element.querySelector('img')).toBeNull();
        expect(element.querySelector('.maplibregl-ctrl-geocoder--result-title')?.textContent).toBe('<img src=x onerror=alert(1)>');
    });
});
