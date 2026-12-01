import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  BarChart3,
  Cloud,
  CloudRain,
  Droplets,
  FileText,
  Map as MapIcon,
  MapPin,
  Menu,
  Search,
  Sparkles,
  Sun,
  Thermometer,
  Wind,
  X,
} from 'lucide-react';
import { BASE_PATH, pickLeadStation, searchStations, type StationListItem } from '../shared/stations';
import { analyze } from './analysis';
import { MONTHS, type StationData } from './climate';
import SparkMap from './SparkMap';
import SparkSections from './SparkSections';
import { useCompact } from './ui';

interface SparkAppProps {
  stations: StationListItem[];
  selectedStationId: string;
  setSelectedStationId: (id: string) => void;
  selectedMonth: number;
  setSelectedMonth: (month: number) => void;
}

const TOC = [
  { id: 'sec-summary', label: '总览', icon: FileText },
  { id: 'sec-temperature', label: '气温', icon: Thermometer },
  { id: 'sec-clouds', label: '云量', icon: Cloud },
  { id: 'sec-precipitation', label: '降水', icon: CloudRain },
  { id: 'sec-humidity', label: '湿度', icon: Droplets },
  { id: 'sec-wind', label: '风', icon: Wind },
  { id: 'sec-tourism', label: '最佳访问时间', icon: Sparkles },
  { id: 'sec-solar', label: '太阳能', icon: Sun },
  { id: 'sec-map', label: '站点地图', icon: MapIcon },
];

const SparkApp: React.FC<SparkAppProps> = ({
  stations,
  selectedStationId,
  setSelectedStationId,
  selectedMonth,
  setSelectedMonth,
}) => {
  const compact = useCompact(640);
  const [data, setData] = useState<StationData | null>(null);
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState<'page' | 'map'>('page');
  const [chartsOnly, setChartsOnly] = useState(false);
  const [activeSection, setActiveSection] = useState('sec-summary');
  const [drawerOpen, setDrawerOpen] = useState(false);

  // 搜索状态
  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedStation = useMemo(
    () => stations.find(item => item.id === selectedStationId) ?? pickLeadStation(stations),
    [stations, selectedStationId]
  );

  const activeId = selectedStationId || selectedStation?.id || 'prefecture-guangzhou';

  useEffect(() => {
    if (!activeId) return;
    let cancelled = false;
    setLoading(true);
    fetch(`${BASE_PATH}data/${activeId}.json`)
      .then(res => res.json())
      .then((json: StationData) => {
        if (!cancelled) {
          setData(json);
          setLoading(false);
        }
      })
      .catch(err => {
        console.error('Failed to load station data:', err);
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeId]);

  const analysis = useMemo(() => (data ? analyze(data) : null), [data]);

  // 监听章节滚动，高亮左侧目录
  useEffect(() => {
    if (viewMode !== 'page' || !analysis) return undefined;
    const ids = TOC.map(item => item.id);
    const onScroll = () => {
      const threshold = 130;
      let current = ids[0];
      for (const id of ids) {
        const el = document.getElementById(id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= threshold) current = id;
      }
      setActiveSection(current);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, [viewMode, analysis]);

  const matches = useMemo(() => searchStations(stations, query, 12), [stations, query]);

  const groupedStations = useMemo(() => {
    const map = new Map<string, StationListItem[]>();
    stations.forEach(item => {
      const prov = item.province || '其他地区';
      if (!map.has(prov)) map.set(prov, []);
      map.get(prov)!.push(item);
    });
    return Array.from(map.entries()).map(([province, items]) => ({ province, items }));
  }, [stations]);

  const selectCity = (id: string) => {
    setSelectedStationId(id);
    setQuery('');
    setSearchFocused(false);
    setDrawerOpen(false);
    if (viewMode === 'map') setViewMode('page');
  };

  const cityDisplay = selectedStation?.city_short_zh || selectedStation?.city || data?.metadata.city || '广州';
  const cityFull = selectedStation?.city || data?.metadata.city || '广州市';
  const provinceName = selectedStation?.province || data?.metadata.province || '';
  const distinctProvince = provinceName && provinceName !== cityFull ? provinceName : '';

  return (
    <div id="top" className="min-h-screen bg-[#f6f8fb] text-[#0f1a2e]">
      {/* 顶部白色导航栏（仿 WeatherSpark 顶栏） */}
      <header className="sticky top-0 z-40 border-b border-[#e3e8ef] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-[58px] w-full max-w-[1280px] items-center justify-between gap-2 px-3 sm:h-[62px] sm:gap-4 sm:px-5 lg:px-8">
          {/* 品牌 + 主导航 */}
          <div className="flex shrink-0 items-center gap-3 sm:gap-5">
            <a href="#top" className="flex items-center gap-2 text-[#0f1a2e] no-underline">
              <span
                aria-hidden="true"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#2563eb] via-[#0ea5e9] to-[#14b8a6] shadow-sm"
              >
                <svg viewBox="0 0 24 24" className="h-[19px] w-[19px]" fill="none">
                  <circle cx="15.5" cy="7.5" r="3.2" fill="#fde047" />
                  <path
                    d="M7.2 15.8h8.6a3.1 3.1 0 0 0 .4-6.17 4.4 4.4 0 0 0-8.46-1.18A3.35 3.35 0 0 0 7.2 15.8Z"
                    fill="#ffffff"
                  />
                  <path
                    d="M5.5 18.8c2.2 0 3.2-1 5.4-1s3.2 1 5.4 1c1.1 0 1.9-.3 2.5-.7"
                    stroke="#bae6fd"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
              <span className="hidden text-[17px] font-extrabold tracking-tight sm:inline">
                WeatherWhisper
              </span>
            </a>

            <button
              type="button"
              onClick={() => setViewMode('page')}
              className={`hidden h-[62px] items-center border-b-2 text-[14px] font-bold transition md:inline-flex ${
                viewMode === 'page'
                  ? 'border-[#2563eb] text-[#0f1a2e]'
                  : 'border-transparent text-[#64748b] hover:text-[#0f1a2e]'
              }`}
            >
              常年气候
            </button>
          </div>

          {/* 居中城市搜索框 */}
          <div className="relative min-w-0 flex-1 max-w-[420px]">
            <div className="flex h-[38px] items-center gap-2 rounded-xl border border-[#d6dde8] bg-white px-3 transition focus-within:border-[#2563eb] focus-within:ring-2 focus-within:ring-[#2563eb]/15">
              <Search size={15} className="shrink-0 text-[#64748b]" />
              <input
                ref={inputRef}
                value={searchFocused ? query : query || (distinctProvince ? `${cityDisplay} · ${distinctProvince}` : cityFull)}
                onFocus={() => {
                  setSearchFocused(true);
                  setQuery('');
                }}
                onBlur={() => window.setTimeout(() => setSearchFocused(false), 160)}
                onChange={e => setQuery(e.target.value)}
                placeholder="搜索城市、省份、拼音或站号…"
                aria-label="搜索城市或行政区"
                className="w-full min-w-0 bg-transparent text-[14px] font-semibold text-[#0f1a2e] outline-none placeholder:font-normal placeholder:text-[#94a3b8]"
              />
              {searchFocused || query ? (
                <button
                  type="button"
                  onMouseDown={e => e.preventDefault()}
                  onClick={() => {
                    setQuery('');
                    inputRef.current?.focus();
                  }}
                  aria-label="清空搜索"
                  className="rounded-md p-0.5 text-[#64748b] hover:bg-[#f1f5f9] hover:text-[#0f1a2e]"
                >
                  <X size={15} />
                </button>
              ) : null}
            </div>

            {searchFocused ? (
              <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 max-h-[320px] overflow-auto rounded-xl border border-[#d6dde8] bg-white p-1.5 shadow-[0_14px_36px_rgba(15,23,42,.14)]">
                {query.trim() ? (
                  matches.length ? (
                    matches.map(item => (
                      <button
                        key={item.id}
                        type="button"
                        onMouseDown={e => e.preventDefault()}
                        onClick={() => selectCity(item.id)}
                        className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-[13.5px] transition hover:bg-[#eff6ff]"
                      >
                        <span className="truncate font-bold text-[#0f1a2e]">{item.city}</span>
                        <span className="shrink-0 text-[12px] text-[#64748b]">
                          {item.province || '中国'} · {item.source_station_id || item.id}
                        </span>
                      </button>
                    ))
                  ) : (
                    <div className="px-3 py-3 text-[13px] text-[#64748b]">未找到匹配的城市或行政区</div>
                  )
                ) : (
                  <div className="p-2">
                    <div className="mb-1.5 px-1 text-[11.5px] font-semibold text-[#64748b]">
                      热门城市（或输入关键字检索全国 {stations.length || 339} 城）
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        ['prefecture-beijing', '北京'],
                        ['prefecture-shanghai', '上海'],
                        ['prefecture-guangzhou', '广州'],
                        ['prefecture-shenzhen', '深圳'],
                        ['prefecture-chengdu', '成都'],
                        ['prefecture-hangzhou', '杭州'],
                        ['prefecture-kunming', '昆明'],
                        ['prefecture-harbin', '哈尔滨'],
                        ['prefecture-lhasa', '拉萨'],
                        ['prefecture-sanya', '三亚'],
                      ]
                        .filter(([id]) => stations.some(s => s.id === id))
                        .map(([id, label]) => (
                          <button
                            key={id}
                            type="button"
                            onMouseDown={e => e.preventDefault()}
                            onClick={() => selectCity(id)}
                            className={`rounded-lg border px-2.5 py-1 text-[12.5px] font-semibold transition ${
                              id === activeId
                                ? 'border-[#2563eb] bg-[#eff6ff] text-[#1d4ed8]'
                                : 'border-[#e2e8f0] bg-[#f8fafc] text-[#334155] hover:border-[#cbd5e1] hover:bg-white'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            ) : null}
          </div>

          {/* 右侧控制区：页面/地图切换 + 移动端菜单 */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <div className="hidden items-center rounded-xl border border-[#dfe5ec] bg-[#f4f6fa] p-0.5 sm:inline-flex">
              <button
                type="button"
                onClick={() => setViewMode('page')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-semibold transition ${
                  viewMode === 'page'
                    ? 'bg-white text-[#0f1a2e] shadow-sm'
                    : 'text-[#64748b] hover:text-[#0f1a2e]'
                }`}
              >
                <FileText size={14} />
                页面
              </button>
              <button
                type="button"
                onClick={() => setViewMode('map')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-semibold transition ${
                  viewMode === 'map'
                    ? 'bg-white text-[#0f1a2e] shadow-sm'
                    : 'text-[#64748b] hover:text-[#0f1a2e]'
                }`}
              >
                <MapIcon size={14} />
                地图
              </button>
            </div>

            <button
              type="button"
              onClick={() => setViewMode(v => (v === 'map' ? 'page' : 'map'))}
              aria-label="切换地图视图"
              className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition sm:hidden ${
                viewMode === 'map'
                  ? 'border-[#2563eb] bg-[#eff6ff] text-[#1d4ed8]'
                  : 'border-[#dfe5ec] bg-white text-[#334155]'
              }`}
            >
              <MapIcon size={17} />
            </button>

            <button
              type="button"
              onClick={() => setDrawerOpen(o => !o)}
              aria-label="打开城市与目录菜单"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#dfe5ec] bg-white text-[#334155] transition hover:bg-[#f8fafc] lg:hidden"
            >
              {drawerOpen ? <X size={17} /> : <Menu size={17} />}
            </button>
          </div>
        </div>
      </header>

      {/* 移动端 / 平板端展开抽屉：按省选城 + 月份高亮 + 目录 */}
      {drawerOpen ? (
        <div className="border-b border-[#e3e8ef] bg-white px-4 py-4 shadow-sm lg:hidden">
          <div className="mx-auto max-w-[1280px] space-y-4">
            <div>
              <label htmlFor="spark-province-select" className="block text-[12px] font-semibold text-[#64748b]">
                按省份选择行政区（{stations.length || 339} 城）
              </label>
              <select
                id="spark-province-select"
                value={activeId}
                onChange={e => selectCity(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#d6dde8] bg-white px-3 py-2 text-[14px] font-semibold text-[#0f1a2e] outline-none focus:border-[#2563eb]"
              >
                {groupedStations.map(group => (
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

            <div>
              <div className="text-[12px] font-semibold text-[#64748b]">高亮月份（同步图表标线与月度表）</div>
              <div className="mt-1.5 grid grid-cols-6 gap-1.5">
                {MONTHS.map((label, i) => {
                  const m = i + 1;
                  const active = m === selectedMonth;
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => {
                        setSelectedMonth(m);
                        setDrawerOpen(false);
                      }}
                      className={`rounded-lg border py-1.5 text-[12.5px] font-semibold ${
                        active
                          ? 'border-[#d99b18] bg-[#fdf3d7] text-[#0f1a2e]'
                          : 'border-[#e2e8f0] bg-[#f8fafc] text-[#334155]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {TOC.map(item => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={() => {
                    setViewMode('page');
                    setDrawerOpen(false);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-1.5 text-[12.5px] font-semibold text-[#334155]"
                >
                  <item.icon size={13} className="text-[#64748b]" />
                  {item.label}
                </a>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* 主容器 */}
      <div className="mx-auto w-full max-w-[1280px] px-4 pb-16 pt-4 sm:px-6 sm:pt-6 lg:px-8">
        {/* 面包屑 + 仅看图表开关 */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <nav aria-label="面包屑" className="flex flex-wrap items-center gap-1.5 text-[13px] text-[#64748b]">
            <span className="font-medium text-[#2563eb]">中国</span>
            {distinctProvince ? (
              <>
                <span className="text-[#94a3b8]">›</span>
                <span className="font-medium text-[#2563eb]">{distinctProvince}</span>
              </>
            ) : null}
            <span className="text-[#94a3b8]">›</span>
            <span className="font-semibold text-[#475569]">{cityFull}</span>
          </nav>

          {viewMode === 'page' ? (
            <button
              type="button"
              role="switch"
              aria-checked={chartsOnly}
              onClick={() => setChartsOnly(v => !v)}
              className="inline-flex items-center gap-2 rounded-xl border border-[#dfe5ec] bg-white px-3 py-1.5 text-[13px] font-semibold text-[#334155] transition hover:border-[#cbd5e1]"
            >
              <span
                className={`relative inline-flex h-[18px] w-[32px] items-center rounded-full transition ${
                  chartsOnly ? 'bg-[#2563eb]' : 'bg-[#dbe2ea]'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition ${
                    chartsOnly ? 'translate-x-[15px]' : 'translate-x-[2px]'
                  }`}
                />
              </span>
              <BarChart3 size={14} className="text-[#64748b] sm:hidden" />
              <span className="hidden sm:inline">仅看图表</span>
            </button>
          ) : null}
        </div>

        {/* 主标题 */}
        <h1 className="mt-2.5 text-[28px] font-extrabold leading-[1.2] tracking-tight text-[#0f1a2e] sm:mt-3 sm:text-[38px]">
          {cityFull}全年气候与平均天气
        </h1>

        {/* 移动端横向快捷章节导航 */}
        {viewMode === 'page' ? (
          <div className="-mx-4 mt-3.5 flex gap-1.5 overflow-x-auto px-4 pb-1 no-scrollbar lg:hidden">
            {TOC.map(item => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className={`shrink-0 rounded-full border px-3 py-1 text-[12.5px] font-semibold transition ${
                  activeSection === item.id
                    ? 'border-[#2563eb] bg-[#eff6ff] text-[#1d4ed8]'
                    : 'border-[#dfe5ec] bg-white text-[#475569]'
                }`}
              >
                {item.label}
              </a>
            ))}
          </div>
        ) : null}

        {/* 主体布局：桌面端左侧固定边栏 + 右侧主列；移动端单列 */}
        {viewMode === 'map' ? (
          <div className="mt-5">
            <SparkMap
              onStationSelect={selectCity}
              selectedMonth={selectedMonth}
              selectedStationId={activeId}
              compact={compact}
            />
          </div>
        ) : (
          <div className="mt-5 grid min-w-0 items-start gap-8 lg:grid-cols-[216px_minmax(0,1fr)]">
            {/* 左侧固定边栏（仅桌面端显示） */}
            <aside className="sticky top-[78px] hidden space-y-4 lg:block">
              {/* 站点定位概览卡 */}
              <div className="overflow-hidden rounded-2xl border border-[#e3e8ef] bg-white">
                <div className="bg-[radial-gradient(circle_at_30%_30%,#dbeafe_0%,#eff6ff_55%,#f8fafc_100%)] px-3.5 py-3">
                  <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#0f1a2e]">
                    <MapPin size={14} className="shrink-0 text-[#2563eb]" />
                    <span className="truncate">{cityFull}</span>
                  </div>
                  <div className="mt-1 text-[11.5px] text-[#64748b] tabular-nums">
                    {data?.metadata.lat != null && data?.metadata.lon != null
                      ? `${data.metadata.lat.toFixed(2)}°N, ${data.metadata.lon.toFixed(2)}°E`
                      : provinceName || '中国'}
                    {data?.metadata.elev != null ? ` · ${data.metadata.elev.toFixed(0)}m` : ''}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#94a3b8] tabular-nums">
                    WMO {data?.metadata.wmo || selectedStation?.source_station_id || '—'}
                  </div>
                </div>
                <div className="border-t border-[#edf1f5] px-3 py-2">
                  <select
                    aria-label="按省份切换城市"
                    value={activeId}
                    onChange={e => selectCity(e.target.value)}
                    className="w-full rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-2 py-1.5 text-[12px] font-semibold text-[#334155] outline-none focus:border-[#2563eb]"
                  >
                    {groupedStations.map(group => (
                      <optgroup key={group.province} label={group.province}>
                        {group.items.map(item => (
                          <option key={item.id} value={item.id}>
                            {item.city}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>
              </div>

              {/* 月份选择网格（仿 WeatherSpark 左侧 Full Year + 12月） */}
              <div className="rounded-2xl border border-[#e3e8ef] bg-white p-2.5">
                <div className="mb-2 flex items-center justify-between px-1 text-[11.5px] font-bold text-[#475569]">
                  <span>高亮月份</span>
                  <span className="rounded-md bg-[#fdf3d7] px-1.5 py-0.5 text-[#9a6700]">
                    {MONTHS[selectedMonth - 1]}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {MONTHS.map((label, i) => {
                    const m = i + 1;
                    const active = m === selectedMonth;
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() => setSelectedMonth(m)}
                        className={`rounded-md py-1 text-[12px] font-semibold transition ${
                          active
                            ? 'bg-[#fdf3d7] text-[#0f1a2e] ring-1 ring-[#e2b64c]'
                            : 'text-[#475569] hover:bg-[#f1f5f9] hover:text-[#0f1a2e]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 章节目录 */}
              <nav aria-label="章节目录" className="space-y-0.5">
                {TOC.map(item => {
                  const active = activeSection === item.id;
                  return (
                    <a
                      key={item.id}
                      href={`#${item.id}`}
                      className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13.5px] font-semibold transition ${
                        active
                          ? 'border border-[#e3e8ef] bg-white text-[#0f1a2e] shadow-[0_1px_3px_rgba(15,23,42,.05)]'
                          : 'border border-transparent text-[#475569] hover:bg-white/70 hover:text-[#0f1a2e]'
                      }`}
                    >
                      <item.icon size={15} className={active ? 'text-[#c8463b]' : 'text-[#64748b]'} />
                      <span>{item.label}</span>
                    </a>
                  );
                })}
              </nav>
            </aside>

            {/* 右侧主内容列 */}
            <main className="min-w-0 space-y-6">
              {loading && !analysis ? (
                <div className="rounded-2xl border border-[#e3e8ef] bg-white p-8 text-[14px] text-[#64748b]">
                  正在加载 {cityFull} 气候数据…
                </div>
              ) : data && analysis ? (
                <SparkSections
                  data={data}
                  a={analysis}
                  selectedMonth={selectedMonth}
                  onMonthChange={setSelectedMonth}
                  compact={compact}
                  chartsOnly={chartsOnly}
                />
              ) : (
                <div className="rounded-2xl border border-[#e3e8ef] bg-white p-8 text-[14px] text-[#64748b]">
                  暂无可用的气候常年数据。
                </div>
              )}

              <div className="pt-4">
                <SparkMap
                  onStationSelect={selectCity}
                  selectedMonth={selectedMonth}
                  selectedStationId={activeId}
                  compact={compact}
                />
              </div>
            </main>
          </div>
        )}

        {/* 页脚 */}
        <footer className="mt-14 flex flex-wrap items-center justify-between gap-3 border-t border-[#e3e8ef] pt-5 text-[12.5px] text-[#64748b]">
          <div>
            WeatherWhisper · 中国 339 城气候年鉴 · 1991–2020 WMO 常年值（NOAA GSOD &amp; NASA POWER/MERRA-2）
          </div>
          <a
            href="#top"
            className="inline-flex items-center gap-1 rounded-full border border-[#dfe5ec] bg-white px-3 py-1 font-semibold text-[#334155] transition hover:border-[#cbd5e1] hover:text-[#0f1a2e]"
          >
            <ArrowUp size={12} />
            回到顶部
          </a>
        </footer>
      </div>
    </div>
  );
};

export default SparkApp;
