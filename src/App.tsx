import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  MapPin,
  Search,
  CalendarDays,
  ThermometerSun,
  CloudRain,
  CloudSun,
  Sparkles,
  X,
  Map as MapIcon,
  ArrowUp,
} from 'lucide-react';
import ClimateMap from './components/ClimateMap';
import ClimateDashboard from './components/ClimateDashboard';

type StationFeature = {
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

type StationListItem = StationFeature['properties'] & {
  id: string;
  city: string;
  province?: string;
};

const BASE_PATH = import.meta.env.BASE_URL;
const MONTH_LABELS = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];

const SECTION_LINKS = [
  { href: '#sec-overview', label: '全年总览' },
  { href: '#sec-tourism', label: '旅游指数' },
  { href: '#sec-temp', label: '温度与日变化' },
  { href: '#sec-cloud-precip', label: '云量与降水' },
  { href: '#sec-humidity-wind', label: '湿度与风速' },
  { href: '#sec-solar', label: '太阳能' },
  { href: '#sec-monthly', label: '月度详情' },
  { href: '#sec-table', label: '月度表' },
  { href: '#climate-map', label: '站点地图' },
];

function pickLeadStation(stations: StationListItem[]) {
  const preferred = stations.find(item => item.id === 'prefecture-guangzhou')
    ?? stations.find(item => item.id === 'prefecture-shijiazhuang')
    ?? stations.find(item => item.id === '583620');
  return preferred ?? stations[0] ?? null;
}

function App() {
  const [stations, setStations] = useState<StationListItem[]>([]);
  const [selectedStationId, setSelectedStationId] = useState<string>('');
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1);
  const [query, setQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch(`${BASE_PATH}data/stations.geojson`)
      .then(res => res.json())
      .then((json: { features?: StationFeature[] }) => {
        const unique = new Map<string, StationListItem>();
        (json.features || []).forEach(feature => {
          const id = feature.properties?.id;
          const city = feature.properties?.city;
          if (!id || !city || unique.has(id)) return;
          unique.set(id, {
            ...feature.properties,
            id,
            city,
          });
        });
        const list = Array.from(unique.values()).sort((a, b) => {
          const left = `${a.province || ''}${a.city}`;
          const right = `${b.province || ''}${b.city}`;
          return left.localeCompare(right, 'zh-Hans-CN');
        });
        setStations(list);
      })
      .catch(err => console.error('Failed to load stations.geojson:', err));
  }, []);

  useEffect(() => {
    if (!stations.length) return;
    if (selectedStationId && stations.some(item => item.id === selectedStationId)) return;
    const lead = pickLeadStation(stations);
    if (lead) setSelectedStationId(lead.id);
  }, [stations, selectedStationId]);

  const selectedStation = useMemo(
    () => stations.find(item => item.id === selectedStationId) ?? pickLeadStation(stations),
    [stations, selectedStationId]
  );

  const searchMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return stations.filter(item => {
      const hay = `${item.city} ${item.city_en || ''} ${item.province || ''} ${item.province_en || ''} ${item.id} ${item.source_station_id || ''} ${item.source_station_name || ''} ${item.station_match_quality || ''} ${item.best_time || ''} ${item.overview || ''}`.toLowerCase();
      return hay.includes(q);
    }).slice(0, 10);
  }, [stations, query]);

  const groupedStationOptions = useMemo(() => {
    const groups = new Map<string, StationListItem[]>();
    stations.forEach(item => {
      const province = item.province || '其他地区';
      if (!groups.has(province)) groups.set(province, []);
      groups.get(province)!.push(item);
    });
    return Array.from(groups.entries()).map(([province, items]) => ({ province, items }));
  }, [stations]);

  const showSearchSuggestions = isSearchFocused && query.trim().length > 0;

  const handleSearchSelect = (item: StationListItem) => {
    setSelectedStationId(item.id);
    setQuery('');
    setIsSearchFocused(false);
  };

  const quickMetrics = useMemo(() => {
    if (!selectedStation) return [];
    return [
      {
        icon: ThermometerSun,
        label: '年均气温',
        value: selectedStation.avg_temp != null ? `${Number(selectedStation.avg_temp).toFixed(1)}°C` : '—',
        accent: 'text-sky-300',
      },
      {
        icon: CloudRain,
        label: '年降水量',
        value: selectedStation.total_precip != null ? `${Number(selectedStation.total_precip).toFixed(0)} mm` : '—',
        accent: 'text-cyan-300',
      },
      {
        icon: CloudSun,
        label: '平均云量',
        value: selectedStation.avg_cloud != null ? `${Number(selectedStation.avg_cloud).toFixed(1)}%` : '—',
        accent: 'text-amber-200',
      },
      {
        icon: Sparkles,
        label: '旅游均分',
        value: selectedStation.tourism_score_avg != null ? `${Number(selectedStation.tourism_score_avg).toFixed(1)} / 10` : '—',
        accent: 'text-teal-300',
      },
    ];
  }, [selectedStation]);

  const focusCitySearch = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.setTimeout(() => searchInputRef.current?.focus(), 220);
  };

  return (
    <div id="top" className="relative min-h-screen overflow-x-clip text-slate-100">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_top_left,rgba(56,189,248,.14),transparent_38%),radial-gradient(circle_at_88%_12%,rgba(20,184,166,.11),transparent_32%),linear-gradient(180deg,#020617_0%,#06101f_55%,#020617_100%)]" />

      <nav
        aria-label="页面快捷控制栏"
        className="sticky top-0 z-40 border-b border-white/10 bg-slate-950/90 backdrop-blur-xl"
      >
        <div className="mx-auto flex min-h-[50px] w-full max-w-[1440px] items-center justify-between gap-1.5 px-3 py-2 sm:gap-2 sm:px-5 lg:px-8">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
            <a
              href="#top"
              className="shrink-0 text-[13px] font-black tracking-tight text-white sm:text-base"
            >
              Weather<span className="text-cyan-300">Whisper</span>
            </a>
            {selectedStation ? (
              <button
                type="button"
                onClick={focusCitySearch}
                className="inline-flex min-w-0 items-center gap-1 rounded-full border border-white/10 bg-white/[0.06] px-2 py-1 text-xs font-medium text-slate-200 transition hover:border-cyan-400/30 hover:bg-white/10 sm:px-2.5"
                title="点击搜索切换城市"
              >
                <MapPin size={12} className="shrink-0 text-cyan-300" />
                <span className="truncate max-w-[92px] sm:max-w-[180px]">
                  {selectedStation.city_short_zh || selectedStation.city}
                </span>
              </button>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <label className="relative inline-flex items-center">
              <CalendarDays size={13} className="pointer-events-none absolute left-2 text-cyan-300 sm:left-2.5" />
              <select
                aria-label="快速切换高亮月份"
                value={selectedMonth}
                onChange={e => setSelectedMonth(Number(e.target.value))}
                className="h-8 appearance-none rounded-full border border-cyan-400/30 bg-cyan-400/10 pl-6 pr-5 text-xs font-medium text-cyan-100 outline-none transition hover:bg-cyan-400/15 sm:pl-7 sm:pr-6"
              >
                {MONTH_LABELS.map((label, idx) => (
                  <option key={label} value={idx + 1} className="bg-slate-950 text-white">
                    {label}
                  </option>
                ))}
              </select>
              <span className="pointer-events-none absolute right-2 text-[10px] text-cyan-200/80">▾</span>
            </label>

            <a
              href="#climate-map"
              className="inline-flex h-8 items-center gap-1 rounded-full border border-white/10 bg-white/[0.06] px-2.5 text-xs font-medium text-slate-200 transition hover:border-white/20 hover:bg-white/10 hover:text-white"
            >
              <MapIcon size={13} className="text-cyan-300" />
              <span>地图</span>
            </a>
          </div>
        </div>
      </nav>

      <div className="relative mx-auto w-full max-w-[1440px] px-3 pb-10 pt-3.5 sm:px-5 sm:pt-5 lg:px-8 lg:pt-6">
        <header className="relative z-20 rounded-[22px] border border-white/10 bg-white/[0.05] p-4 shadow-[0_24px_70px_rgba(0,0,0,.35)] backdrop-blur-2xl sm:rounded-[28px] sm:p-6">
          <div className="grid min-w-0 gap-5 lg:grid-cols-[1.2fr_.8fr] lg:items-start">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-medium tracking-[0.14em] text-cyan-300/90 uppercase">
                <span>中国 339 城气候年鉴</span>
                <span className="text-slate-600">·</span>
                <span className="text-slate-400">1991–2020 WMO 常年值</span>
              </div>

              <div className="mt-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h1 className="break-words text-3xl font-black tracking-tight text-white sm:text-4xl lg:text-[42px]">
                  {selectedStation ? selectedStation.city : '中国气候页'}
                </h1>
                {selectedStation ? (
                  <span className="text-xs font-medium text-slate-400 sm:text-sm">
                    {selectedStation.province ? `${selectedStation.province} · ` : ''}
                    {selectedStation.admin_level || '地级行政区'}
                    {selectedStation.source_station_id ? ` · 站号 ${selectedStation.source_station_id}` : ''}
                  </span>
                ) : null}
              </div>

              <p className="mt-2.5 text-[13.5px] leading-6 text-slate-300/95 sm:text-sm sm:leading-7">
                {selectedStation?.overview || '以全年时间轴展示中国 339 个地级行政区、直辖市及特别行政区的温度、云量、降水、湿度、风速与旅游舒适度。'}
              </p>

              {selectedStation?.best_time ? (
                <div className="mt-3 inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1 text-xs font-medium text-emerald-200">
                  <Sparkles size={13} className="shrink-0" />
                  <span>最佳访问：{selectedStation.best_time}</span>
                </div>
              ) : null}

              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
                {quickMetrics.map(item => (
                  <div
                    key={item.label}
                    className="min-w-0 rounded-2xl border border-white/[0.08] bg-slate-950/55 px-3 py-2.5 sm:px-3.5 sm:py-3"
                  >
                    <div className="flex items-center gap-1.5 text-slate-400">
                      <item.icon size={14} className={`shrink-0 ${item.accent}`} />
                      <span className="truncate text-[11px] font-medium">{item.label}</span>
                    </div>
                    <div className="mt-1.5 whitespace-nowrap text-base font-bold text-white tabular-nums sm:text-lg">
                      {item.value}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="min-w-0 rounded-2xl border border-white/10 bg-slate-950/60 p-3.5 sm:p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-white sm:text-sm">切换城市 / 行政区</div>
                <span className="text-[11px] text-slate-400 tabular-nums">{stations.length || 339} 个条目</span>
              </div>

              <div className="relative mt-2.5">
                <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 transition focus-within:border-cyan-400/50 focus-within:bg-white/[0.09]">
                  <Search size={16} className="shrink-0 text-slate-400" />
                  <input
                    ref={searchInputRef}
                    value={query}
                    onFocus={() => setIsSearchFocused(true)}
                    onBlur={() => window.setTimeout(() => setIsSearchFocused(false), 150)}
                    onChange={e => setQuery(e.target.value)}
                    placeholder="搜索城市、省份、拼音或站号…"
                    className="w-full bg-transparent text-base text-white outline-none placeholder:text-slate-500 sm:text-sm"
                  />
                  {query ? (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      aria-label="清空搜索"
                      className="rounded-full p-0.5 text-slate-400 hover:bg-white/10 hover:text-white"
                    >
                      <X size={15} />
                    </button>
                  ) : null}
                </div>

                {showSearchSuggestions ? (
                  <div className="absolute left-0 right-0 top-[calc(100%+.4rem)] z-50 max-h-64 overflow-auto rounded-xl border border-white/15 bg-slate-950/95 p-1.5 shadow-2xl shadow-black/60 backdrop-blur-xl">
                    {searchMatches.length ? searchMatches.map(item => (
                      <button
                        key={item.id}
                        type="button"
                        onMouseDown={e => e.preventDefault()}
                        onClick={() => handleSearchSelect(item)}
                        className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left text-sm text-slate-200 transition hover:bg-cyan-400/15 hover:text-white"
                      >
                        <span className="truncate font-semibold text-white">{item.city}</span>
                        <span className="shrink-0 text-xs text-slate-400">
                          {item.province || '其他地区'} · {item.source_station_id || item.id}
                        </span>
                      </button>
                    )) : (
                      <div className="px-3 py-3 text-sm text-slate-400">没有匹配的行政区</div>
                    )}
                  </div>
                ) : null}
              </div>

              <div className="mt-2.5">
                <label className="sr-only" htmlFor="station-province-select">
                  按省份选择行政区
                </label>
                <select
                  id="station-province-select"
                  value={selectedStationId}
                  onChange={e => {
                    setSelectedStationId(e.target.value);
                    setQuery('');
                  }}
                  className="w-full rounded-xl border border-white/15 bg-slate-950/90 px-3 py-2.5 text-base text-white outline-none transition focus:border-cyan-400/50 sm:text-sm"
                >
                  {groupedStationOptions.map(group => (
                    <optgroup key={group.province} label={group.province}>
                      {group.items.map(item => (
                        <option key={item.id} value={item.id}>
                          {item.city} ({item.source_station_id || item.id})
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </header>

        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1 no-scrollbar sm:mt-4 sm:flex-wrap">
          {SECTION_LINKS.map(link => (
            <a
              key={link.href}
              href={link.href}
              className="shrink-0 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-cyan-400/35 hover:bg-cyan-400/10 hover:text-white"
            >
              {link.label}
            </a>
          ))}
        </div>

        <main className="mt-3.5 space-y-4 sm:mt-5 sm:space-y-6">
          <ClimateDashboard
            stationId={selectedStationId || selectedStation?.id || 'prefecture-guangzhou'}
            selectedMonth={selectedMonth}
            onMonthChange={setSelectedMonth}
          />

          <ClimateMap
            onStationSelect={setSelectedStationId}
            selectedMonth={selectedMonth}
            selectedStationId={selectedStationId}
          />
        </main>

        <footer className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5 text-xs text-slate-500">
          <div>
            WeatherWhisper · 覆盖中国 339 个地级行政区 / 直辖市 / 特别行政区 · 主曲线基于 1991–2020 WMO 常年值（NOAA GSOD &amp; NASA POWER/MERRA-2）
          </div>
          <a
            href="#top"
            className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            <ArrowUp size={12} />
            <span>回到顶部</span>
          </a>
        </footer>
      </div>
    </div>
  );
}

export default App;
