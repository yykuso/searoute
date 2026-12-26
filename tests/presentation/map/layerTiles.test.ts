import { describe, expect, it } from 'vitest';
import { LAYERS_CONFIG } from '../../../src/config/layerConfig';
import { getLayerTile, sortLayerIds } from '../../../src/presentation/map/layerTiles';

describe('layerTiles', () => {
    it('設定にあるすべてのレイヤーに表示名がある', () => {
        const layers = LAYERS_CONFIG;
        const ids = Object.values(layers).flatMap((group) => Object.keys(group));
        expect(ids.filter((id) => !getLayerTile(id).label)).toEqual([]);
    });

    it('運航中の航路がない期間限定航路は選択肢に出さない', () => {
        expect(Object.keys(LAYERS_CONFIG.geojson)).not.toContain('geojson_limited_sea_route');
    });

    it('国内航路を先頭に並べ、未定義のレイヤーは末尾に置く', () => {
        expect(sortLayerIds(['geojson_new', 'geojson_port', 'geojson_cruise', 'geojson_sea_route']))
            .toEqual(['geojson_sea_route', 'geojson_cruise', 'geojson_port', 'geojson_new']);
        expect(getLayerTile('geojson_new').label).toBeUndefined();
    });

    it('航路・港の並びでは、航路（周遊船まで）のあとに港・空港を置く', () => {
        expect(sortLayerIds(Object.keys(LAYERS_CONFIG.geojson)).slice(-3)).toEqual(['geojson_cruise', 'geojson_port', 'geojson_airport']);
    });
});
