/**
 * 港ドロワーに出す発着航路・行き先・港ページリンクを portData.geojson から組み立てる
 */
import { normalizeRouteLayer } from '../domain/routePage';
import { ROUTE_LAYER_CONFIGS } from '../config/routeLayers';
import { buildPortPagePath } from '../domain/portPage';
import type { PortCollection } from '../domain/seaRoute';

export interface PortDrawerRoute {
    routeId: string;
    sourceId: string;
    routeName: string;
}

export interface PortDrawerPlace {
    placeId: string;
    name: string;
    /** 港ページがあればそのパス */
    href: string | null;
}

export interface PortDrawerInfo {
    routes: PortDrawerRoute[];
    destinations: PortDrawerPlace[];
    portPagePath: string | null;
    /** 乗り場の属する地名（港ページのリンク文言） */
    placeName: string | undefined;
    guide: string | undefined;
}

/** pmtiles のレイヤー名 → 地図の sourceId */
const SOURCE_ID_BY_LAYER = new Map<string, string>(
    Object.entries(ROUTE_LAYER_CONFIGS).flatMap(([sourceId, config]): Array<[string, string]> => (config.sourceLayer ? [[config.sourceLayer, sourceId]] : [])),
);

export function buildPortDrawerInfo(portId: string | undefined, data: PortCollection | null | undefined): PortDrawerInfo {
    const properties = portId ? data?.features.find((feature) => feature.properties.portId === portId)?.properties : undefined;
    if (!properties) {
        return { routes: [], destinations: [], portPagePath: null, placeName: undefined, guide: undefined };
    }

    const places = data?.places ?? {};
    const routes: PortDrawerRoute[] = [];
    const destinationIds: string[] = [];
    for (const route of properties.routes ?? []) {
        const sourceId = SOURCE_ID_BY_LAYER.get(normalizeRouteLayer(route.layer));
        if (!sourceId) continue;
        routes.push({ routeId: String(route.routeId), sourceId, routeName: route.routeName || String(route.routeId) });
        for (const placeId of route.dests ?? []) {
            if (placeId !== properties.placeId && !destinationIds.includes(placeId)) destinationIds.push(placeId);
        }
    }

    const destinations = destinationIds.flatMap((placeId) => {
        const place = places[placeId];
        return place ? [{ placeId, name: place.name, href: place.hasPage ? buildPortPagePath(placeId) : null }] : [];
    });
    const placeId = properties.placeId;
    return {
        routes,
        destinations,
        portPagePath: placeId && places[placeId]?.hasPage ? buildPortPagePath(placeId) : null,
        placeName: placeId ? places[placeId]?.name : undefined,
        guide: properties.guide || undefined,
    };
}
