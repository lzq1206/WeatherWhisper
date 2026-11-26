import React, { useEffect, useMemo, useState } from 'react';
import DeckGL from '@deck.gl/react';
import { ScatterplotLayer } from '@deck.gl/layers';
import { Map } from 'react-map-gl/maplibre';
import { ArrowUp, MapPin } from 'lucide-react';
import InterpolationLayer from '../layers/InterpolationLayer';

interface StationFeature {
  type: 'Feature';
  geometry: {
    type: 'Point';
    coordinates: [number, number];
  };
  properties: {
    id: string;
    city: string;
    province?: string;
    [key: string]: any;
  };
}

interface ClimateMapProps {
  onStationSelect: (stationId: string) => void;
  selectedMonth: number;
  selectedStationId?: string;
}

const BASE_PATH = import.meta.env.BASE_URL;
const METRICS = [
  { id: 'avg_temp', label: '温度', unit: '°C', note: '年平均气温' },
  { id: 'total_precip', label: '降水', unit: 'mm', note: '年降水量' },
  { id: 'avg_humidity', label: '湿度', unit: '%', note: '年平均湿度' },
  { id: 'avg_wind', label: '风速', unit: 'm/s', note: '年平均风速' },
  { id: 'total_solar', label: '太阳辐射', unit: 'kWh/m²', note: '全年累计辐射' },
  { id: 'avg_cloud', label: '云量', unit: '%', note: '年平均云量' },
  { id: 'water_temp', label: '水温', unit: '°C', note: '估算水温' },
  { id: 'growing_season', label: '生长季', unit: '天', note: '适宜生长天数' },
  { id: 'solar_energy', label: '太阳能', unit: 'kWh', note: '可用太阳能潜力' },
];

const ClimateMap: React.FC<ClimateMapProps> = ({ onStationSelect, selectedMonth, selectedStationId }) => {
  const [data, setData] = useState<StationFeature[]>([]);
  const [metric, setMetric] = useState('avg_temp');
  const [justSelectedCity, setJustSelectedCity] = useState<string | null>(null);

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
      id: 'idw-layer',
      data,
      getPosition: (d: any) => d.geometry.coordinates,
      getValue: (d: any) => Number(d.properties[metric]) || 0,
      p: 2.5,
      opacity: 0.5,
      pickable: false,
    }),
    new ScatterplotLayer({
      id: 'stations-layer',
      data,
      pickable: true,
      radiusScale: 6,
      radiusMinPixels: 5,
      getPosition: (d: any) => d.geometry.coordinates,
      getRadius: (d: any) => (d.properties.id === selectedStationId ? 2400 : 1400),
      getFillColor: (d: any) => (d.properties.id === selectedStationId ? [34, 211, 238, 240] : [255, 255, 255, 200]),
      getLineColor: (d: any) => (d.properties.id === selectedStationId ? [255, 255, 255, 220] : [10, 15, 30, 180]),
      lineWidthMinPixels: 1,
      onClick: (info: any) => {
        if (info.object) {
          onStationSelect(info.object.properties.id);
          setJustSelectedCity(info.object.properties.city);
        }
      },
    }),
  ], [data, metric, onStationSelect, selectedStationId]);

  const initialViewState = useMemo(() => {
    const isNarrow = typeof window !== 'undefined' && window.innerWidth < 640;
    return {
      longitude: 104.5,
      latitude: 35.5,
      zoom: isNarrow ? 2.65 : 3.45,
      pitch: 0,
      bearing: 0,
    };
  }, []);

  const visibleStations = data.length;

  return (
    <section
      id="climate-map"
      className="section-anchor overflow-hidden rounded-[22px] border border-white/10 bg-white/[0.05] shadow-[0_24px_70px_rgba(0,0,0,.35)] backdrop-blur-2xl sm:rounded-[28px]"
    >
      <div className="border-b border-white/10 bg-slate-950/60 px-3.5 py-3.5 sm:px-5 sm:py-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] uppercase tracking-[0.2em] text-slate-400">Climate map</div>
            <h2 className="mt-0.5 text-lg font-bold text-white sm:text-xl">中国气候站点地图</h2>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="rounded-full border border-cyan-400/25 bg-cyan-400/10 px-2.5 py-1 text-cyan-200 tabular-nums">
              {visibleStations} 站
            </span>
            {selectedFeature ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-1 text-slate-200">
                <MapPin size={12} className="text-cyan-300" />
                <span>{selectedFeature.properties.city}</span>
              </span>
            ) : null}
          </div>
        </div>

        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar sm:flex-wrap sm:overflow-visible">
          {METRICS.map(m => {
            const active = metric === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMetric(m.id)}
                className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs transition-all duration-200 ${
                  active
                    ? 'border-cyan-400/50 bg-cyan-400/20 font-semibold text-white shadow-[0_0_16px_rgba(34,211,238,.2)]'
                    : 'border-white/10 bg-white/[0.04] text-slate-300 hover:border-white/20 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span>{m.label}</span>
                {m.unit ? <span className="ml-1 text-[10px] text-slate-400">{m.unit}</span> : null}
              </button>
            );
          })}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <span>
            当前图层：<span className="font-medium text-slate-200">{currentMetric.label}</span>（{currentMetric.note}）· 高亮 {selectedMonth} 月
          </span>
          <span className="hidden sm:inline">点击地图圆点切换主视图城市</span>
        </div>
      </div>

      <div className="relative h-[400px] w-full sm:h-[520px] lg:h-[620px]">
        <DeckGL
          initialViewState={initialViewState}
          controller={true}
          layers={layers}
          style={{ width: '100%', height: '100%' }}
          getTooltip={({ object }: any) => {
            if (!object) return null;
            return {
              html: `
                <div style="background: rgba(2,6,23,0.92); color: white; padding: 10px 12px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.15); font-family: sans-serif; min-width: 150px; box-shadow: 0 18px 40px rgba(0,0,0,.35);">
                  <div style="font-weight: 700; margin-bottom: 4px; font-size: 13px;">${object.properties.city}</div>
                  <div style="display: flex; justify-content: space-between; gap: 16px; align-items: center; font-size: 12px; line-height: 1.5;">
                    <span style="opacity: 0.72;">${currentMetric.label}</span>
                    <span style="font-weight: 600; color: #67e8f9;">${object.properties[metric]}${currentMetric.unit}</span>
                  </div>
                </div>
              `,
              style: { backgroundColor: 'transparent', padding: '0px' },
            };
          }}
        >
          <Map
            style={{ width: '100%', height: '100%' }}
            mapStyle="https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json"
          />
        </DeckGL>

        <div className="pointer-events-none absolute inset-x-3 bottom-3 z-20 flex items-end justify-between gap-2 sm:inset-x-4 sm:bottom-4">
          <div className="rounded-xl border border-white/10 bg-slate-950/80 px-3 py-1.5 text-[11px] text-slate-300 backdrop-blur-md">
            点击地图圆点切换站点 · 仅作区域分布参考
          </div>

          {justSelectedCity ? (
            <button
              type="button"
              onClick={() => {
                window.scrollTo({ top: 0, behavior: 'smooth' });
                setJustSelectedCity(null);
              }}
              className="pointer-events-auto inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-slate-950/90 px-3 py-1.5 text-xs font-medium text-cyan-200 shadow-lg backdrop-blur-md transition hover:bg-cyan-500/20"
            >
              <ArrowUp size={13} />
              <span>查看 {justSelectedCity} 详情</span>
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export default ClimateMap;
