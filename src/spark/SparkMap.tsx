import React, { useEffect, useMemo, useState } from 'react';
import DeckGL from '@deck.gl/react';
import { ScatterplotLayer } from '@deck.gl/layers';
import { Map } from 'react-map-gl/maplibre';
import { MapPin } from 'lucide-react';
import InterpolationLayer from '../layers/InterpolationLayer';
import { BASE_PATH, type StationFeature } from '../shared/stations';

interface SparkMapProps {
  onStationSelect: (stationId: string) => void;
  selectedMonth: number;
  selectedStationId?: string;
  compact?: boolean;
}

const METRICS = [
  { id: 'avg_temp', label: '年均温', unit: '°C' },
  { id: 'total_precip', label: '年降水', unit: 'mm' },
  { id: 'avg_humidity', label: '湿度', unit: '%' },
  { id: 'avg_wind', label: '风速', unit: 'm/s' },
  { id: 'total_solar', label: '太阳辐射', unit: 'kWh/m²' },
  { id: 'avg_cloud', label: '云量', unit: '%' },
  { id: 'tourism_score_avg', label: '旅游指数', unit: '' },
];

/** 浅色年鉴风格的中国站点分布地图（Carto Positron 底图）。 */
const SparkMap: React.FC<SparkMapProps> = ({ onStationSelect, selectedMonth, selectedStationId, compact }) => {
  const [data, setData] = useState<StationFeature[]>([]);
  const [metric, setMetric] = useState('avg_temp');

  useEffect(() => {
    fetch(`${BASE_PATH}data/stations.geojson`)
      .then(res => res.json())
      .then((json: { features?: StationFeature[] }) => {
        const unique = new globalThis.Map<string, StationFeature>();
        (json.features || []).forEach(feature => {
          const id = feature.properties?.id;
          if (!id || unique.has(id)) return;
          unique.set(id, feature);
        });
        setData(Array.from(unique.values()));
      })
      .catch(err => console.error('Failed to load stations:', err));
  }, []);

  const currentMetric = METRICS.find(item => item.id === metric) || METRICS[0];
  const selectedFeature = useMemo(
    () => data.find(item => item.properties.id === selectedStationId),
    [data, selectedStationId]
  );

  const layers = useMemo(() => [
    new InterpolationLayer({
      id: 'spark-idw-layer',
      data,
      getPosition: (d: any) => d.geometry.coordinates,
      getValue: (d: any) => Number(d.properties[metric]) || 0,
      p: 2.5,
      opacity: 0.35,
      pickable: false,
    }),
    new ScatterplotLayer({
      id: 'spark-stations-layer',
      data,
      pickable: true,
      radiusScale: 6,
      radiusMinPixels: 4.5,
      getPosition: (d: any) => d.geometry.coordinates,
      getRadius: (d: any) => (d.properties.id === selectedStationId ? 2600 : 1400),
      getFillColor: (d: any) => (d.properties.id === selectedStationId ? [37, 99, 235, 255] : [15, 26, 46, 190]),
      getLineColor: (d: any) => (d.properties.id === selectedStationId ? [255, 255, 255, 255] : [255, 255, 255, 210]),
      lineWidthMinPixels: 1.5,
      onClick: (info: any) => {
        if (info.object) onStationSelect(info.object.properties.id);
      },
    }),
  ], [data, metric, onStationSelect, selectedStationId]);

  const initialViewState = useMemo(() => ({
    longitude: selectedFeature?.geometry.coordinates[0] ?? 104.5,
    latitude: selectedFeature?.geometry.coordinates[1] ?? 35.5,
    zoom: compact ? 2.7 : 3.55,
    pitch: 0,
    bearing: 0,
  }), [compact, selectedFeature]);

  return (
    <section
      id="sec-map"
      className="-mx-4 overflow-hidden border-y border-[#e3e8ef] bg-white sm:mx-0 sm:rounded-2xl sm:border"
    >
      <div className="border-b border-[#edf1f5] px-4 py-3.5 sm:px-6 sm:py-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[16px] font-bold text-[#0f1a2e] sm:text-[17px]">中国气候站点地图</h3>
            <p className="mt-0.5 text-[12.5px] text-[#64748b]">
              点击地图圆点切换城市 · 共 {data.length || 339} 个行政区 · 当前查看 {selectedMonth} 月
            </p>
          </div>
          {selectedFeature ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#dbe2ea] bg-[#f8fafc] px-2.5 py-1 text-[12px] font-semibold text-[#1f2937]">
              <MapPin size={12} className="text-[#2563eb]" />
              {selectedFeature.properties.city}
            </span>
          ) : null}
        </div>

        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar sm:flex-wrap">
          {METRICS.map(m => {
            const active = metric === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMetric(m.id)}
                className={`shrink-0 rounded-lg border px-2.5 py-1 text-[12px] font-semibold transition ${
                  active
                    ? 'border-[#2563eb] bg-[#eff6ff] text-[#1d4ed8]'
                    : 'border-[#e2e8f0] bg-white text-[#475569] hover:border-[#cbd5e1] hover:text-[#0f1a2e]'
                }`}
              >
                {m.label}
                {m.unit ? <span className="ml-1 font-normal text-[#94a3b8]">{m.unit}</span> : null}
              </button>
            );
          })}
        </div>
      </div>

      <div className="relative h-[420px] w-full sm:h-[520px]">
        <DeckGL
          initialViewState={initialViewState}
          controller={true}
          layers={layers}
          style={{ width: '100%', height: '100%' }}
          getTooltip={({ object }: any) => {
            if (!object) return null;
            const raw = object.properties[metric];
            const val = raw != null && Number.isFinite(Number(raw)) ? `${Number(raw).toFixed(metric === 'total_precip' ? 0 : 1)}${currentMetric.unit}` : '—';
            return {
              html: `
                <div style="background:#ffffff;color:#0f1a2e;padding:8px 10px;border-radius:10px;border:1px solid #dbe2ea;font-family:sans-serif;min-width:140px;box-shadow:0 8px 24px rgba(15,23,42,.12);">
                  <div style="font-weight:700;font-size:13px;margin-bottom:2px;">${object.properties.city}</div>
                  <div style="display:flex;justify-content:space-between;gap:12px;font-size:12px;color:#475569;">
                    <span>${currentMetric.label}</span>
                    <b style="color:#1d4ed8;">${val}</b>
                  </div>
                </div>
              `,
              style: { backgroundColor: 'transparent', padding: '0px' },
            };
          }}
        >
          <Map
            style={{ width: '100%', height: '100%' }}
            mapStyle="https://basemaps.cartocdn.com/gl/positron-gl-style/style.json"
          />
        </DeckGL>
      </div>
    </section>
  );
};

export default SparkMap;
