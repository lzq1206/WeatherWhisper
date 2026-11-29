export type StationFeature = {
  type: 'Feature';
  geometry: { type: 'Point'; coordinates: [number, number] };
  properties: {
    id: string;
    city: string;
    province?: string;
    best_time?: string;
    overview?: string;
    avg_temp?: number;
    total_precip?: number;
    avg_humidity?: number;
    avg_wind?: number;
    total_solar?: number;
    avg_cloud?: number;
    tourism_score_avg?: number;
    water_temp?: number;
    growing_season?: number;
    solar_energy?: number;
    [key: string]: any;
  };
};

export type StationListItem = StationFeature['properties'] & {
  id: string;
  city: string;
  province?: string;
};

export const BASE_PATH = import.meta.env.BASE_URL;

export function pickLeadStation(stations: StationListItem[]) {
  const preferred = stations.find(item => item.id === 'prefecture-guangzhou')
    ?? stations.find(item => item.id === 'prefecture-shijiazhuang')
    ?? stations.find(item => item.id === '583620');
  return preferred ?? stations[0] ?? null;
}

export async function loadStations(): Promise<StationListItem[]> {
  const res = await fetch(`${BASE_PATH}data/stations.geojson`);
  const json: { features?: StationFeature[] } = await res.json();
  const unique = new Map<string, StationListItem>();
  (json.features || []).forEach(feature => {
    const id = feature.properties?.id;
    const city = feature.properties?.city;
    if (!id || !city || unique.has(id)) return;
    unique.set(id, { ...feature.properties, id, city });
  });
  return Array.from(unique.values()).sort((a, b) => {
    const left = `${a.province || ''}${a.city}`;
    const right = `${b.province || ''}${b.city}`;
    return left.localeCompare(right, 'zh-Hans-CN');
  });
}

export function searchStations(stations: StationListItem[], query: string, limit = 10) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return stations.filter(item => {
    const hay = `${item.city} ${item.city_short_zh || ''} ${item.city_en || ''} ${item.province || ''} ${item.province_en || ''} ${item.id} ${item.source_station_id || ''} ${item.source_station_name || ''}`.toLowerCase();
    return hay.includes(q);
  }).slice(0, limit);
}
