/** 空港・航空路線（air-routes-data の GeoJSON）の型と純関数 */

export interface AirportProperties {
    /** 空港の ID（OurAirports の ident）。IATA コードのない空港もあるため、これで引く */
    id: string;
    iata: string | null;
    icao: string | null;
    name: string;
    nameJa: string | null;
    /** 国コード（ISO 3166-1 の 2 文字） */
    country: string;
    routeCount: number;
}

export interface Airport extends AirportProperties {
    coordinates: [number, number];
}

export interface AirRoute {
    from: string;
    to: string;
    airlines: Array<{ name: string; nameJa: string | null; seasonal: boolean }>;
    /** vrs は未確認（廃止した路線や貨物便が混ざることがある） */
    source: 'wikipedia' | 'official' | 'vrs';
}

export interface AirDestination {
    airport: Airport;
    airlines: Array<{ name: string; seasonal: boolean }>;
    unverified: boolean;
}

export interface AirDestinations {
    /** その空港と同じ国 */
    domestic: AirDestination[];
    international: AirDestination[];
}

export function getAirportName(airport: Pick<AirportProperties, 'name' | 'nameJa'>): string {
    return airport.nameJa ?? airport.name;
}

/** ある空港の行き先。路線の多い空港から並べる */
export function buildDestinations(airportId: string, routes: readonly AirRoute[], airports: ReadonlyMap<string, Airport>): AirDestinations {
    const country = airports.get(airportId)?.country;
    const destinations = routes.flatMap(({ from, to, airlines, source }): AirDestination[] => {
        if (from !== airportId && to !== airportId) return [];
        const airport = airports.get(from === airportId ? to : from);
        if (!airport) return [];
        return [{
            airport,
            airlines: airlines.map(({ name, nameJa, seasonal }) => ({ name: nameJa ?? name, seasonal })),
            unverified: source === 'vrs',
        }];
    }).sort((a, b) => b.airport.routeCount - a.airport.routeCount || a.airport.id.localeCompare(b.airport.id));
    return {
        domestic: destinations.filter(({ airport }) => airport.country === country),
        international: destinations.filter(({ airport }) => airport.country !== country),
    };
}

/** 行き先を国ごとにまとめる。行き先の多い国から並べる（同じ数なら元の順） */
export function groupByCountry(destinations: readonly AirDestination[]): Array<{ country: string; destinations: AirDestination[] }> {
    const groups = new Map<string, AirDestination[]>();
    for (const destination of destinations) {
        const { country } = destination.airport;
        groups.set(country, [...(groups.get(country) ?? []), destination]);
    }
    return [...groups].map(([country, items]) => ({ country, destinations: items }))
        .sort((a, b) => b.destinations.length - a.destinations.length);
}

const RADIAN = Math.PI / 180;
/** 弧の折れ線 1 本あたりの角度の目安 */
const ARC_STEP_DEGREES = 2;

/** 2 点を結ぶ大圏の線。日付変更線をまたぐときは、経度を ±180 度の先まで続ける */
export function greatCircle(from: [number, number], to: [number, number]): [number, number][] {
    const toVector = ([lng, lat]: [number, number]) => {
        const [x, y] = [lng * RADIAN, lat * RADIAN];
        return [Math.cos(y) * Math.cos(x), Math.cos(y) * Math.sin(x), Math.sin(y)];
    };
    const [a, b] = [toVector(from), toVector(to)];
    const angle = Math.acos(Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
    const sin = Math.sin(angle);
    const steps = Math.max(1, Math.ceil(angle / RADIAN / ARC_STEP_DEGREES));

    const line: [number, number][] = [from];
    for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        let [lng, lat] = to;
        // 同じ点・正反対の点は大圏が決まらないので、終点へまっすぐ結ぶ
        if (i < steps && sin > 1e-6) {
            const [p, q] = [Math.sin((1 - t) * angle) / sin, Math.sin(t * angle) / sin];
            const [x, y, z] = a.map((v, axis) => p * v + q * b[axis]);
            lng = Math.atan2(y, x) / RADIAN;
            lat = Math.atan2(z, Math.hypot(x, y)) / RADIAN;
        } else if (i < steps) continue;
        const previous = line[line.length - 1][0];
        line.push([lng + Math.round((previous - lng) / 360) * 360, lat]);
    }
    return line;
}
