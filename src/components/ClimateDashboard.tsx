import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as echarts from 'echarts';
import {
  X,
  Thermometer,
  Droplets,
  Wind,
  Sun,
  Cloud,
  Calendar,
  MapPin,
  Compass,
  Umbrella,
  Gauge,
  Sparkles,
  ChevronRight,
} from 'lucide-react';
import TimeSlider from './TimeSlider';

interface CategoryPct {
  label: string;
  pct: number;
}

interface MonthData {
  temp_avg: number;
  temp_max: number;
  temp_min: number;
  apparent_temp_avg?: number;
  dew_point_avg?: number;
  humidity: number;
  wind: number;
  wind_dir?: number | null;
  wind_dir_text?: string;
  precip: number;
  precip_days?: number;
  precip_probability?: number;
  solar: number;
  cloud: number;
  opaque_cloud?: number;
  visibility?: number | null;
  sunny_rate?: number;
  cloud_score?: number;
  precip_score?: number;
  tourism_temp_score?: number;
  tourism_score?: number;
  beach_score?: number;
  comfort_label?: string;
  cloud_categories?: Record<string, CategoryPct>;
  humidity_comfort?: Record<string, CategoryPct>;
}

interface HourData {
  temp?: number;
  apparent_temp?: number;
  humidity?: number;
  dew_point?: number;
  cloud?: number;
  opaque_cloud?: number;
  wind?: number;
  precip?: number;
  tourism_score?: number;
}

interface DailyClimateData {
  doy: number;
  date: string;
  temp_avg: number;
  temp_max: number;
  temp_min: number;
  apparent_temp: number;
  dew_point: number;
  humidity: number;
  cloud: number;
  wind: number;
  precip_31d: number;
  wet_probability: number;
  solar_kwh: number;
}

interface StationData {
  metadata: { city: string; state: string; country?: string; wmo: string; lat?: number; lon?: number; elev?: number };
  yearly: {
    avg_temp: number;
    total_precip: number;
    avg_humidity: number;
    avg_wind: number;
    total_solar: number;
    avg_cloud: number;
    avg_opaque_cloud?: number;
    avg_visibility?: number | null;
    avg_apparent_temp?: number;
    avg_dew_point?: number;
    water_temp: number;
    growing_season: number;
    best_time: string;
    best_tourism_months?: string;
    tourism_score_avg?: number;
    beach_score_avg?: number;
    tourism_peak_month?: number | null;
    overview: string;
    solar_energy: number;
    data_source?: string;
    method_note?: string;
    climate_normal_period?: string;
    temperature_source?: string;
    gridded_source?: string;
  };
  monthly: Record<string, MonthData>;
  daily_climatology?: DailyClimateData[];
  cloud_category_climatology?: Record<string, string>;
  hourly_monthly?: Record<string, Record<string, HourData>>;
  methodology?: any;
}

interface ClimateDashboardProps {
  stationId: string;
  selectedMonth: number;
  onMonthChange?: (month: number) => void;
  onClose?: () => void;
}

const BASE_PATH = import.meta.env.BASE_URL;
const MONTHS = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];
const CLOUD_KEYS = ['clear', 'mostly_clear', 'partly_cloudy', 'mostly_cloudy', 'overcast'];
const CLOUD_LABELS: Record<string, string> = {
  clear: '晴天',
  mostly_clear: '大部分晴天',
  partly_cloudy: '部分多云',
  mostly_cloudy: '大部分多云',
  overcast: '阴天',
};
const CLOUD_COLORS: Record<string, string> = {
  clear: '#60a5fa',
  mostly_clear: '#93c5fd',
  partly_cloudy: '#cbd5e1',
  mostly_cloudy: '#94a3b8',
  overcast: '#475569',
};
const HUMIDITY_KEYS = ['dry', 'comfortable', 'humid', 'muggy', 'oppressive', 'miserable'];
const HUMIDITY_LABELS: Record<string, string> = {
  dry: '干燥',
  comfortable: '舒适',
  humid: '潮湿',
  muggy: '闷热',
  oppressive: '闷热难受',
  miserable: '极为难受',
};
const HUMIDITY_COLORS: Record<string, string> = {
  dry: '#bae6fd',
  comfortable: '#86efac',
  humid: '#fde68a',
  muggy: '#fdba74',
  oppressive: '#f472b6',
  miserable: '#ef4444',
};
const ABSOLUTE_TEMP_PIECES = [
  { lt: -10, label: '< -10°C', color: '#313695' },
  { gte: -10, lt: 0, label: '-10–0°C', color: '#4575b4' },
  { gte: 0, lt: 5, label: '0–5°C', color: '#74add1' },
  { gte: 5, lt: 10, label: '5–10°C', color: '#abd9e9' },
  { gte: 10, lt: 15, label: '10–15°C', color: '#e0f3f8' },
  { gte: 15, lt: 20, label: '15–20°C', color: '#d9ef8b' },
  { gte: 20, lt: 24, label: '20–24°C', color: '#fee08b' },
  { gte: 24, lt: 28, label: '24–28°C', color: '#fdae61' },
  { gte: 28, lt: 32, label: '28–32°C', color: '#f46d43' },
  { gte: 32, lt: 36, label: '32–36°C', color: '#d73027' },
  { gte: 36, label: '≥ 36°C', color: '#a50026' },
];

function oneDecimal(value: number | undefined | null, suffix = '') {
  return value == null || Number.isNaN(Number(value)) ? '—' : `${Number(value).toFixed(1)}${suffix}`;
}

function twoDecimal(value: number | undefined | null, suffix = '') {
  return value == null || Number.isNaN(Number(value)) ? '—' : `${Number(value).toFixed(2)}${suffix}`;
}

function asPctCloud(value: number | undefined | null) {
  if (value == null || Number.isNaN(Number(value))) return 0;
  const n = Number(value);
  return n <= 10 ? n * 10 : n;
}

function fallbackTourismScore(item: MonthData) {
  const temp = Number(item.apparent_temp_avg ?? item.temp_avg);
  const cloudPct = asPctCloud(item.opaque_cloud ?? item.cloud);
  const precipProb = Number(item.precip_probability ?? 0);
  const tempScore = Math.max(0, Math.min(10, 10 - Math.abs(temp - 23) / 14 * 10));
  const cloudScore = Math.max(1, 10 - cloudPct / 100 * 9);
  const precipScore = Math.max(0, 10 - precipProb / 100 * 10);
  return Math.round((0.5 * tempScore + 0.25 * cloudScore + 0.25 * precipScore) * 10) / 10;
}

function chartLifecycle(ref: React.RefObject<HTMLDivElement>, option: any) {
  if (!ref.current) return undefined;
  const el = ref.current;
  const chart = echarts.init(el);
  chart.setOption(option);
  const handleResize = () => chart.resize();
  window.addEventListener('resize', handleResize);
  const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
  observer?.observe(el);
  return () => {
    window.removeEventListener('resize', handleResize);
    observer?.disconnect();
    chart.dispose();
  };
}

const ClimateDashboard: React.FC<ClimateDashboardProps> = ({ stationId, selectedMonth, onMonthChange, onClose }) => {
  const [data, setData] = useState<StationData | null>(null);
  const [compactDailyAxis, setCompactDailyAxis] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  const summaryChartRef = useRef<HTMLDivElement>(null);
  const tempChartRef = useRef<HTMLDivElement>(null);
  const hourlyChartRef = useRef<HTMLDivElement>(null);
  const cloudChartRef = useRef<HTMLDivElement>(null);
  const precipChartRef = useRef<HTMLDivElement>(null);
  const humidityChartRef = useRef<HTMLDivElement>(null);
  const windChartRef = useRef<HTMLDivElement>(null);
  const solarChartRef = useRef<HTMLDivElement>(null);
  const tourismChartRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onResize = () => setCompactDailyAxis(window.innerWidth < 640);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!stationId) return;
    fetch(`${BASE_PATH}data/${stationId}.json`)
      .then(res => res.json())
      .then(setData)
      .catch(err => console.error('Failed to load station data:', err));
  }, [stationId]);

  const monthlySorted = useMemo(() => {
    if (!data) return [] as (MonthData & { month: number; tourism_score: number; sunny_rate: number; precip_probability: number })[];
    return Object.entries(data.monthly)
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([month, value]) => ({
        ...value,
        month: Number(month),
        tourism_score: value.tourism_score ?? fallbackTourismScore(value),
        sunny_rate: value.sunny_rate ?? Math.max(0, 100 - asPctCloud(value.opaque_cloud ?? value.cloud)),
        precip_probability: value.precip_probability ?? 0,
      }));
  }, [data]);

  const dailyClimate = data?.daily_climatology || [];
  const dailyCloudCategories = useMemo(() => {
    const source = data?.cloud_category_climatology;
    if (!source) return null;
    const parsed = Object.fromEntries(CLOUD_KEYS.map(key => [key, String(source[key] || '').split(',').map(Number)]));
    return CLOUD_KEYS.every(key => parsed[key].length === 365 && parsed[key].every(Number.isFinite)) ? parsed : null;
  }, [data]);
  const dailyXAxis = dailyClimate.map(item => item.date);
  const dailyAxisLabel = (value: string) => {
    if (!value.endsWith('-01')) return '';
    const month = Number(value.slice(0, 2));
    return compactDailyAxis && month % 2 === 0 ? '' : `${month}月`;
  };
  const selectedMonthArea = dailyClimate.length ? [[
    { xAxis: `${String(selectedMonth).padStart(2, '0')}-01` },
    { xAxis: `${String(selectedMonth).padStart(2, '0')}-${new Date(2021, selectedMonth, 0).getDate()}` },
  ]] : [];

  const selectedIndex = Math.min(Math.max(selectedMonth, 1), 12) - 1;
  const selected = monthlySorted[selectedIndex];
  const indexOfMax = (fn: (m: MonthData) => number) => monthlySorted.reduce((best, item, idx) => fn(item) > fn(monthlySorted[best]) ? idx : best, 0);
  const indexOfMin = (fn: (m: MonthData) => number) => monthlySorted.reduce((best, item, idx) => fn(item) < fn(monthlySorted[best]) ? idx : best, 0);

  const hottest = monthlySorted.length ? indexOfMax(item => item.temp_max) : 0;
  const coldest = monthlySorted.length ? indexOfMin(item => item.temp_min) : 0;
  const wettest = monthlySorted.length ? indexOfMax(item => item.precip) : 0;
  const driest = monthlySorted.length ? indexOfMin(item => item.precip) : 0;
  const clearest = monthlySorted.length ? indexOfMin(item => asPctCloud(item.opaque_cloud ?? item.cloud)) : 0;
  const cloudiest = monthlySorted.length ? indexOfMax(item => asPctCloud(item.opaque_cloud ?? item.cloud)) : 0;
  const bestTourismMonth = monthlySorted.length ? indexOfMax(item => item.tourism_score ?? fallbackTourismScore(item)) : 0;
  const bestTourismMonths = data?.yearly.best_tourism_months || (monthlySorted[bestTourismMonth] ? MONTHS[bestTourismMonth] : '—');
  const tourismAvg = monthlySorted.length ? monthlySorted.reduce((sum, item) => sum + item.tourism_score, 0) / monthlySorted.length : 0;

  const hourlyHeatmapData = useMemo(() => {
    if (!data?.hourly_monthly) return [] as [number, number, number][];
    const rows: [number, number, number][] = [];
    for (let m = 1; m <= 12; m += 1) {
      for (let h = 0; h < 24; h += 1) {
        const val = data.hourly_monthly[String(m)]?.[String(h)]?.temp ?? monthlySorted[m - 1]?.temp_avg ?? 0;
        rows.push([m - 1, 23 - h, Number(val.toFixed ? val.toFixed(1) : val)]);
      }
    }
    return rows;
  }, [data, monthlySorted]);

  useEffect(() => {
    if (!monthlySorted.length) return;
    const useDaily = dailyClimate.length === 365;
    const xData = useDaily ? dailyXAxis : MONTHS;
    return chartLifecycle(tempChartRef, {
      backgroundColor: 'transparent',
      animationDuration: 420,
      tooltip: { trigger: 'axis', confine: true, backgroundColor: 'rgba(2,6,23,.94)', borderColor: 'rgba(148,163,184,.18)', textStyle: { color: '#fff' } },
      legend: { data: ['平均高温', '平均温度', '平均低温', '体感温度'], textStyle: { color: '#cbd5e1' }, top: 2 },
      grid: { left: 42, right: 20, top: compactDailyAxis ? 74 : 48, bottom: 34 },
      xAxis: { type: 'category', data: xData, boundaryGap: false, axisLabel: { color: '#94a3b8', interval: 0, formatter: useDaily ? dailyAxisLabel : undefined }, axisLine: { lineStyle: { color: 'rgba(148,163,184,.25)' } } },
      yAxis: { type: 'value', name: '°C', nameTextStyle: { color: '#94a3b8' }, axisLabel: { color: '#94a3b8' }, splitLine: { lineStyle: { color: 'rgba(148,163,184,.10)' } } },
      series: [
        { name: '平均高温', type: 'line', showSymbol: !useDaily, smooth: true, data: useDaily ? dailyClimate.map(item => item.temp_max) : monthlySorted.map(item => item.temp_max), lineStyle: { width: 3, color: '#ef4444' }, itemStyle: { color: '#ef4444' }, areaStyle: { opacity: 0.08, color: '#ef4444' } },
        { name: '平均温度', type: 'line', showSymbol: !useDaily, smooth: true, data: useDaily ? dailyClimate.map(item => item.temp_avg) : monthlySorted.map(item => item.temp_avg), lineStyle: { width: 2, color: '#f59e0b' }, itemStyle: { color: '#f59e0b' } },
        { name: '平均低温', type: 'line', showSymbol: !useDaily, smooth: true, data: useDaily ? dailyClimate.map(item => item.temp_min) : monthlySorted.map(item => item.temp_min), lineStyle: { width: 3, color: '#3b82f6' }, itemStyle: { color: '#3b82f6' }, areaStyle: { opacity: 0.08, color: '#3b82f6' } },
        { name: '体感温度', type: 'line', showSymbol: false, smooth: true, data: useDaily ? dailyClimate.map(item => item.apparent_temp) : monthlySorted.map(item => item.apparent_temp_avg ?? item.temp_avg), lineStyle: { width: 2, color: '#f472b6', type: 'dashed' }, itemStyle: { color: '#f472b6' }, markArea: useDaily ? { silent: true, itemStyle: { color: 'rgba(34,211,238,.07)' }, data: selectedMonthArea } : undefined },
      ],
    });
  }, [monthlySorted, dailyClimate, selectedMonth, compactDailyAxis]);

  useEffect(() => {
    if (!hourlyHeatmapData.length) return;
    const hourLabels = Array.from({ length: 24 }, (_, idx) => `${23 - idx}时`);
    return chartLifecycle(hourlyChartRef, {
      backgroundColor: 'transparent',
      animationDuration: 420,
      tooltip: { position: 'top', confine: true, backgroundColor: 'rgba(2,6,23,.94)', borderColor: 'rgba(148,163,184,.18)', textStyle: { color: '#fff' }, formatter: (p: any) => `${MONTHS[p.data[0]]} ${23 - p.data[1]}时<br/>平均温度 ${p.data[2]}°C<br/><span style="opacity:.72">固定绝对温度色阶</span>` },
      grid: { left: 46, right: 16, top: 18, bottom: 96 },
      xAxis: { type: 'category', data: MONTHS, axisLabel: { color: '#94a3b8' }, splitArea: { show: false }, axisLine: { lineStyle: { color: 'rgba(148,163,184,.25)' } } },
      yAxis: { type: 'category', data: hourLabels, axisLabel: { color: '#94a3b8', interval: 1 }, axisLine: { lineStyle: { color: 'rgba(148,163,184,.25)' } } },
      visualMap: {
        type: 'piecewise',
        pieces: ABSOLUTE_TEMP_PIECES,
        orient: 'horizontal',
        left: 'center',
        bottom: 2,
        itemWidth: 16,
        itemHeight: 10,
        itemGap: 6,
        textStyle: { color: '#cbd5e1', fontSize: 10 },
      },
      series: [{ name: '小时温度', type: 'heatmap', data: hourlyHeatmapData, emphasis: { itemStyle: { borderColor: '#fff', borderWidth: 1 } } }],
    });
  }, [hourlyHeatmapData]);

  useEffect(() => {
    if (!monthlySorted.length) return;
    const hasDailyCloudCategories = dailyClimate.length === 365 && dailyCloudCategories;
    if (hasDailyCloudCategories) {
      const clearerShare = dailyClimate.map((_, index) =>
        CLOUD_KEYS.slice(0, 3).reduce((sum, key) => sum + Number(dailyCloudCategories[key][index] ?? 0), 0)
      );
      return chartLifecycle(cloudChartRef, {
        backgroundColor: 'transparent',
        tooltip: {
          trigger: 'axis',
          confine: true,
          backgroundColor: 'rgba(2,6,23,.94)',
          borderColor: 'rgba(148,163,184,.18)',
          textStyle: { color: '#fff' },
          formatter: (params: any[]) => {
            const categories = params.filter(p => CLOUD_KEYS.some(key => CLOUD_LABELS[key] === p.seriesName));
            const clearer = params.find(p => p.seriesName === '较晴朗');
            return [params[0]?.name, ...categories.map(p => `${p.marker}${p.seriesName} ${Number(p.value).toFixed(1)}%`), clearer ? `<b>较晴朗 ${Number(clearer.value).toFixed(1)}%</b>` : ''].filter(Boolean).join('<br/>');
          },
        },
        legend: { data: [...CLOUD_KEYS.map(k => CLOUD_LABELS[k]), '较晴朗'], textStyle: { color: '#cbd5e1' }, top: 2, itemWidth: 18, itemHeight: 10 },
        grid: { left: 44, right: 20, top: compactDailyAxis ? 86 : 62, bottom: 34 },
        xAxis: { type: 'category', data: dailyXAxis, boundaryGap: false, axisLabel: { color: '#94a3b8', interval: 0, formatter: dailyAxisLabel }, axisLine: { lineStyle: { color: 'rgba(148,163,184,.25)' } } },
        yAxis: { type: 'value', min: 0, max: 100, name: '%', nameTextStyle: { color: '#94a3b8' }, axisLabel: { color: '#94a3b8' }, splitLine: { lineStyle: { color: 'rgba(148,163,184,.10)' } } },
        series: [
          ...CLOUD_KEYS.map((key, index) => ({
            name: CLOUD_LABELS[key],
            type: 'line',
            stack: 'cloud-category',
            showSymbol: false,
            smooth: 0.22,
            data: dailyCloudCategories[key],
            lineStyle: { width: 0.6, color: CLOUD_COLORS[key] },
            areaStyle: { opacity: 1, color: CLOUD_COLORS[key] },
            emphasis: { focus: 'series' },
            ...(index === 0 ? { markArea: { silent: true, itemStyle: { color: 'rgba(34,211,238,.05)' }, data: selectedMonthArea } } : {}),
          })),
          { name: '较晴朗', type: 'line', showSymbol: false, smooth: 0.22, data: clearerShare.map(value => Number(value.toFixed(1))), lineStyle: { width: 2, color: '#0f172a' }, itemStyle: { color: '#0f172a' }, z: 10 },
        ],
      });
    }
    return chartLifecycle(cloudChartRef, {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', confine: true, axisPointer: { type: 'shadow' }, backgroundColor: 'rgba(2,6,23,.94)', borderColor: 'rgba(148,163,184,.18)', textStyle: { color: '#fff' } },
      legend: { data: CLOUD_KEYS.map(k => CLOUD_LABELS[k]), textStyle: { color: '#cbd5e1' }, top: 2 },
      grid: { left: 44, right: 20, top: compactDailyAxis ? 82 : 58, bottom: 34 },
      xAxis: { type: 'category', data: MONTHS, axisLabel: { color: '#94a3b8' }, axisLine: { lineStyle: { color: 'rgba(148,163,184,.25)' } } },
      yAxis: { type: 'value', min: 0, max: 100, name: '%', nameTextStyle: { color: '#94a3b8' }, axisLabel: { color: '#94a3b8' }, splitLine: { lineStyle: { color: 'rgba(148,163,184,.10)' } } },
      series: CLOUD_KEYS.map(key => ({
        name: CLOUD_LABELS[key], type: 'bar', stack: 'cloud', barMaxWidth: 28,
        data: monthlySorted.map(item => item.cloud_categories?.[key]?.pct ?? 0),
        itemStyle: { color: CLOUD_COLORS[key] },
      })),
    });
  }, [monthlySorted, dailyClimate, dailyCloudCategories, selectedMonth, compactDailyAxis]);

  useEffect(() => {
    if (!monthlySorted.length) return;
    if (dailyClimate.length === 365) {
      return chartLifecycle(precipChartRef, {
        backgroundColor: 'transparent',
        tooltip: { trigger: 'axis', confine: true, backgroundColor: 'rgba(2,6,23,.94)', borderColor: 'rgba(148,163,184,.18)', textStyle: { color: '#fff' } },
        legend: { data: ['31日滑动降水量', '湿润日概率'], textStyle: { color: '#cbd5e1' }, top: 2 },
        grid: { left: 46, right: 44, top: compactDailyAxis ? 60 : 50, bottom: 34 },
        xAxis: { type: 'category', data: dailyXAxis, boundaryGap: false, axisLabel: { color: '#94a3b8', interval: 0, formatter: dailyAxisLabel }, axisLine: { lineStyle: { color: 'rgba(148,163,184,.25)' } } },
        yAxis: [
          { type: 'value', name: 'mm / 31日', nameTextStyle: { color: '#94a3b8' }, axisLabel: { color: '#94a3b8' }, splitLine: { lineStyle: { color: 'rgba(148,163,184,.10)' } } },
          { type: 'value', min: 0, max: 100, name: '%', nameTextStyle: { color: '#94a3b8' }, axisLabel: { color: '#94a3b8' }, splitLine: { show: false } },
        ],
        series: [
          { name: '31日滑动降水量', type: 'line', showSymbol: false, smooth: true, data: dailyClimate.map(item => item.precip_31d), lineStyle: { width: 3, color: '#3b82f6' }, areaStyle: { opacity: 0.20, color: '#3b82f6' }, markArea: { silent: true, itemStyle: { color: 'rgba(34,211,238,.07)' }, data: selectedMonthArea } },
          { name: '湿润日概率', type: 'line', yAxisIndex: 1, showSymbol: false, smooth: true, data: dailyClimate.map(item => item.wet_probability), lineStyle: { width: 2, color: '#22c55e' } },
        ],
      });
    }
    return chartLifecycle(precipChartRef, {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', confine: true, backgroundColor: 'rgba(2,6,23,.94)', borderColor: 'rgba(148,163,184,.18)', textStyle: { color: '#fff' } },
      legend: { data: ['月降水量', '降水概率', '降水得分'], textStyle: { color: '#cbd5e1' }, top: 2 },
      grid: { left: 46, right: 44, top: compactDailyAxis ? 62 : 50, bottom: 34 },
      xAxis: { type: 'category', data: MONTHS, axisLabel: { color: '#94a3b8' }, axisLine: { lineStyle: { color: 'rgba(148,163,184,.25)' } } },
      yAxis: [
        { type: 'value', name: 'mm', nameTextStyle: { color: '#94a3b8' }, axisLabel: { color: '#94a3b8' }, splitLine: { lineStyle: { color: 'rgba(148,163,184,.10)' } } },
        { type: 'value', min: 0, max: 100, name: '% / score', nameTextStyle: { color: '#94a3b8' }, axisLabel: { color: '#94a3b8' }, splitLine: { show: false } },
      ],
      series: [
        { name: '月降水量', type: 'bar', data: monthlySorted.map(item => item.precip), barMaxWidth: 24, itemStyle: { color: 'rgba(59,130,246,.60)', borderRadius: [8, 8, 0, 0] } },
        { name: '降水概率', type: 'line', yAxisIndex: 1, smooth: true, data: monthlySorted.map(item => item.precip_probability), lineStyle: { width: 3, color: '#22c55e' }, itemStyle: { color: '#22c55e' } },
        { name: '降水得分', type: 'line', yAxisIndex: 1, smooth: true, data: monthlySorted.map(item => (item.precip_score ?? 0) * 10), lineStyle: { width: 2, color: '#a78bfa', type: 'dashed' }, itemStyle: { color: '#a78bfa' } },
      ],
    });
  }, [monthlySorted, dailyClimate, selectedMonth, compactDailyAxis]);

  useEffect(() => {
    if (!monthlySorted.length) return;
    const stackKeys = [...HUMIDITY_KEYS].reverse();
    const normalizedHumidity: Record<string, number[]> = Object.fromEntries(HUMIDITY_KEYS.map(key => [key, monthlySorted.map(item => {
      const total = HUMIDITY_KEYS.reduce((sum, category) => sum + Number(item.humidity_comfort?.[category]?.pct ?? 0), 0);
      return total > 0 ? Number(item.humidity_comfort?.[key]?.pct ?? 0) * 100 / total : 0;
    })]));
    const muggyOrWorse = monthlySorted.map((_, monthIndex) =>
      HUMIDITY_KEYS.slice(3).reduce((sum, key) => sum + normalizedHumidity[key][monthIndex], 0)
    );
    return chartLifecycle(humidityChartRef, {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        confine: true,
        backgroundColor: 'rgba(2,6,23,.94)',
        borderColor: 'rgba(148,163,184,.18)',
        textStyle: { color: '#fff' },
        formatter: (params: any[]) => {
          const categoryRows = HUMIDITY_KEYS.map(key => {
            const item = params.find(p => p.seriesName === HUMIDITY_LABELS[key]);
            return item ? `${item.marker}${item.seriesName} ${Number(item.value).toFixed(1)}%` : '';
          }).filter(Boolean);
          const line = params.find(p => p.seriesName === '闷热及以上');
          return [params[0]?.name, ...categoryRows, line ? `<b>闷热及以上 ${Number(line.value).toFixed(1)}%</b>` : ''].filter(Boolean).join('<br/>');
        },
      },
      legend: { data: [...HUMIDITY_KEYS.map(k => HUMIDITY_LABELS[k]), '闷热及以上'], textStyle: { color: '#cbd5e1' }, top: 2, itemWidth: 18, itemHeight: 10 },
      grid: { left: 42, right: 20, top: compactDailyAxis ? 90 : 66, bottom: 34 },
      xAxis: { type: 'category', data: MONTHS, boundaryGap: false, axisLabel: { color: '#94a3b8' }, axisLine: { lineStyle: { color: 'rgba(148,163,184,.25)' } } },
      yAxis: { type: 'value', min: 0, max: 100, name: '%', nameTextStyle: { color: '#94a3b8' }, axisLabel: { color: '#94a3b8', formatter: '{value}%' }, splitLine: { lineStyle: { color: 'rgba(148,163,184,.10)' } } },
      series: [
        ...stackKeys.map(key => ({
          name: HUMIDITY_LABELS[key], type: 'line', stack: 'dewpoint', smooth: 0.38, showSymbol: false,
          data: normalizedHumidity[key],
          lineStyle: { width: 0.6, color: HUMIDITY_COLORS[key] },
          areaStyle: { opacity: 1, color: HUMIDITY_COLORS[key] },
          emphasis: { focus: 'series' },
        })),
        { name: '闷热及以上', type: 'line', smooth: 0.38, showSymbol: false, data: muggyOrWorse.map(value => Number(value.toFixed(1))), lineStyle: { width: 2, color: '#0f172a' }, itemStyle: { color: '#0f172a' }, z: 10 },
      ],
    });
  }, [monthlySorted, compactDailyAxis]);

  useEffect(() => {
    if (!monthlySorted.length) return;
    if (dailyClimate.length === 365) {
      return chartLifecycle(windChartRef, {
        backgroundColor: 'transparent',
        tooltip: { trigger: 'axis', confine: true, backgroundColor: 'rgba(2,6,23,.94)', borderColor: 'rgba(148,163,184,.18)', textStyle: { color: '#fff' }, formatter: (params: any) => `${params[0].name}<br/>平均风速 ${params[0].value} m/s` },
        grid: { left: 42, right: 20, top: 34, bottom: 38 },
        xAxis: { type: 'category', data: dailyXAxis, boundaryGap: false, axisLabel: { color: '#94a3b8', interval: 0, formatter: dailyAxisLabel }, axisLine: { lineStyle: { color: 'rgba(148,163,184,.25)' } } },
        yAxis: { type: 'value', name: 'm/s', nameTextStyle: { color: '#94a3b8' }, axisLabel: { color: '#94a3b8' }, splitLine: { lineStyle: { color: 'rgba(148,163,184,.10)' } } },
        series: [{ name: '风速', type: 'line', showSymbol: false, smooth: true, data: dailyClimate.map(item => item.wind), lineStyle: { width: 3, color: '#2dd4bf' }, areaStyle: { opacity: 0.14, color: '#2dd4bf' }, markArea: { silent: true, itemStyle: { color: 'rgba(34,211,238,.07)' }, data: selectedMonthArea } }],
      });
    }
    const directions = monthlySorted.map(item => item.wind_dir_text || '—');
    return chartLifecycle(windChartRef, {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', confine: true, backgroundColor: 'rgba(2,6,23,.94)', borderColor: 'rgba(148,163,184,.18)', textStyle: { color: '#fff' }, formatter: (params: any) => {
        const p = Array.isArray(params) ? params[0] : params;
        return `${p.name}<br/>平均风速 ${p.value} m/s<br/>主导风向 ${directions[p.dataIndex]}`;
      } },
      grid: { left: 42, right: 20, top: 34, bottom: 38 },
      xAxis: { type: 'category', data: MONTHS, axisLabel: { color: '#94a3b8' }, axisLine: { lineStyle: { color: 'rgba(148,163,184,.25)' } } },
      yAxis: { type: 'value', name: 'm/s', nameTextStyle: { color: '#94a3b8' }, axisLabel: { color: '#94a3b8' }, splitLine: { lineStyle: { color: 'rgba(148,163,184,.10)' } } },
      series: [{ name: '风速', type: 'bar', data: monthlySorted.map(item => item.wind), barMaxWidth: 24, itemStyle: { color: 'rgba(45,212,191,.65)', borderRadius: [8, 8, 0, 0] }, label: { show: true, position: 'top', color: '#cbd5e1', fontSize: 10, formatter: (p: any) => directions[p.dataIndex] } }],
    });
  }, [monthlySorted, dailyClimate, selectedMonth, compactDailyAxis]);

  useEffect(() => {
    if (dailyClimate.length !== 365) return;
    return chartLifecycle(solarChartRef, {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', confine: true, backgroundColor: 'rgba(2,6,23,.94)', borderColor: 'rgba(148,163,184,.18)', textStyle: { color: '#fff' }, formatter: (params: any) => `${params[0].name}<br/>短波太阳能 ${params[0].value} kWh/m²/日` },
      grid: { left: 48, right: 20, top: 34, bottom: 38 },
      xAxis: { type: 'category', data: dailyXAxis, boundaryGap: false, axisLabel: { color: '#94a3b8', interval: 0, formatter: dailyAxisLabel }, axisLine: { lineStyle: { color: 'rgba(148,163,184,.25)' } } },
      yAxis: { type: 'value', name: 'kWh/m²/日', nameTextStyle: { color: '#94a3b8' }, axisLabel: { color: '#94a3b8' }, splitLine: { lineStyle: { color: 'rgba(148,163,184,.10)' } } },
      series: [{ name: '短波太阳能', type: 'line', showSymbol: false, smooth: true, data: dailyClimate.map(item => item.solar_kwh), lineStyle: { width: 3, color: '#f59e0b' }, areaStyle: { opacity: 0.22, color: '#f59e0b' }, markArea: { silent: true, itemStyle: { color: 'rgba(34,211,238,.07)' }, data: selectedMonthArea } }],
    });
  }, [dailyClimate, selectedMonth, compactDailyAxis]);

  useEffect(() => {
    if (!monthlySorted.length) return;
    return chartLifecycle(tourismChartRef, {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', confine: true, backgroundColor: 'rgba(2,6,23,.94)', borderColor: 'rgba(148,163,184,.18)', textStyle: { color: '#fff' } },
      legend: { data: ['旅游指数', '温度得分', '云量得分', '降水得分', '沙滩/泳池'], textStyle: { color: '#cbd5e1' }, top: 2 },
      grid: { left: 42, right: 20, top: compactDailyAxis ? 84 : 58, bottom: 34 },
      xAxis: { type: 'category', data: MONTHS, axisLabel: { color: '#94a3b8' }, axisLine: { lineStyle: { color: 'rgba(148,163,184,.25)' } } },
      yAxis: { type: 'value', min: 0, max: 10, name: '0-10', nameTextStyle: { color: '#94a3b8' }, axisLabel: { color: '#94a3b8' }, splitLine: { lineStyle: { color: 'rgba(148,163,184,.10)' } } },
      series: [
        { name: '旅游指数', type: 'line', smooth: true, data: monthlySorted.map(item => item.tourism_score), lineStyle: { width: 3, color: '#14b8a6' }, itemStyle: { color: '#14b8a6' }, areaStyle: { opacity: 0.20, color: '#14b8a6' }, markPoint: { data: [{ name: '最佳月', value: monthlySorted[bestTourismMonth]?.tourism_score, xAxis: MONTHS[bestTourismMonth], yAxis: monthlySorted[bestTourismMonth]?.tourism_score }] } },
        { name: '温度得分', type: 'line', smooth: true, data: monthlySorted.map(item => item.tourism_temp_score ?? 0), lineStyle: { width: 2, color: '#ef4444' }, itemStyle: { color: '#ef4444' } },
        { name: '云量得分', type: 'line', smooth: true, data: monthlySorted.map(item => item.cloud_score ?? 0), lineStyle: { width: 2, color: '#60a5fa' }, itemStyle: { color: '#60a5fa' } },
        { name: '降水得分', type: 'line', smooth: true, data: monthlySorted.map(item => item.precip_score ?? 0), lineStyle: { width: 2, color: '#22c55e' }, itemStyle: { color: '#22c55e' } },
        { name: '沙滩/泳池', type: 'line', smooth: true, data: monthlySorted.map(item => item.beach_score ?? 0), lineStyle: { width: 2, color: '#f472b6', type: 'dashed' }, itemStyle: { color: '#f472b6' } },
      ],
    });
  }, [monthlySorted, bestTourismMonth, compactDailyAxis]);

  useEffect(() => {
    if (!monthlySorted.length) return;
    const normalizeCategories = (keys: string[], getter: (item: MonthData, key: string) => number) =>
      Object.fromEntries(keys.map(key => [key, monthlySorted.map(item => {
        const total = keys.reduce((sum, category) => sum + getter(item, category), 0);
        return total > 0 ? getter(item, key) * 100 / total : 0;
      })])) as Record<string, number[]>;
    const cloudBands = normalizeCategories(CLOUD_KEYS, (item, key) => Number(item.cloud_categories?.[key]?.pct ?? 0));
    const humidityBands = normalizeCategories(HUMIDITY_KEYS, (item, key) => Number(item.humidity_comfort?.[key]?.pct ?? 0));
    const clearerShare = monthlySorted.map((_, monthIndex) => CLOUD_KEYS.slice(0, 3).reduce((sum, key) => sum + cloudBands[key][monthIndex], 0));
    const muggyShare = monthlySorted.map((_, monthIndex) => HUMIDITY_KEYS.slice(3).reduce((sum, key) => sum + humidityBands[key][monthIndex], 0));
    const apparentTemps = monthlySorted.map(item => Number(item.apparent_temp_avg ?? item.temp_avg));
    const tourismScores = monthlySorted.map(item => Number(item.tourism_score));
    const tempFloor = Math.floor(Math.min(...apparentTemps) - 3);
    const tempCeiling = Math.ceil(Math.max(...apparentTemps) + 3);
    const sharedXAxis = [0, 1, 2, 3, 4].map(gridIndex => ({
      type: 'category', gridIndex, data: MONTHS, boundaryGap: false,
      axisLabel: { show: gridIndex === 4, color: '#94a3b8', fontSize: 11 },
      axisTick: { show: false },
      axisLine: { show: gridIndex === 4, lineStyle: { color: 'rgba(148,163,184,.28)' } },
      splitLine: { show: true, lineStyle: { color: 'rgba(148,163,184,.08)' } },
    }));
    return chartLifecycle(summaryChartRef, {
      backgroundColor: 'transparent',
      animationDuration: 480,
      tooltip: { trigger: 'axis', confine: true, axisPointer: { type: 'line' }, backgroundColor: 'rgba(2,6,23,.96)', borderColor: 'rgba(148,163,184,.18)', textStyle: { color: '#fff' } },
      axisPointer: { link: [{ xAxisIndex: 'all' }] },
      grid: [
        { left: 62, right: 20, top: '3%', height: '19%' },
        { left: 62, right: 20, top: '25%', height: '13%' },
        { left: 62, right: 20, top: '41%', height: '20%' },
        { left: 62, right: 20, top: '64%', height: '13%' },
        { left: 62, right: 20, top: '80%', height: '14%' },
      ],
      xAxis: sharedXAxis,
      yAxis: [
        { type: 'value', gridIndex: 0, min: 0, max: 100, name: '云量', nameLocation: 'middle', nameGap: 34, nameTextStyle: { color: '#cbd5e1', fontWeight: 700 }, axisLabel: { color: '#64748b', formatter: (v: number) => v === 0 || v === 100 ? `${v}%` : '' }, splitLine: { lineStyle: { color: 'rgba(148,163,184,.10)' } } },
        { type: 'value', gridIndex: 1, min: 0, name: '降水', nameLocation: 'middle', nameGap: 34, nameTextStyle: { color: '#cbd5e1', fontWeight: 700 }, axisLabel: { color: '#64748b', formatter: (v: number) => v === 0 ? '0' : `${v}` }, splitLine: { lineStyle: { color: 'rgba(148,163,184,.10)' } } },
        { type: 'value', gridIndex: 2, min: 0, max: 100, name: '湿度', nameLocation: 'middle', nameGap: 34, nameTextStyle: { color: '#cbd5e1', fontWeight: 700 }, axisLabel: { color: '#64748b', formatter: (v: number) => v === 0 || v === 100 ? `${v}%` : '' }, splitLine: { lineStyle: { color: 'rgba(148,163,184,.10)' } } },
        { type: 'value', gridIndex: 3, min: tempFloor, max: tempCeiling, name: '体感', nameLocation: 'middle', nameGap: 34, nameTextStyle: { color: '#cbd5e1', fontWeight: 700 }, axisLabel: { color: '#64748b', formatter: '{value}°' }, splitLine: { lineStyle: { color: 'rgba(148,163,184,.10)' } } },
        { type: 'value', gridIndex: 4, min: 0, max: 10, name: '旅游', nameLocation: 'middle', nameGap: 34, nameTextStyle: { color: '#cbd5e1', fontWeight: 700 }, axisLabel: { color: '#64748b', formatter: (v: number) => v === 0 || v === 10 ? `${v}` : '' }, splitLine: { lineStyle: { color: 'rgba(148,163,184,.10)' } } },
      ],
      series: [
        ...CLOUD_KEYS.map(key => ({ name: CLOUD_LABELS[key], type: 'line', xAxisIndex: 0, yAxisIndex: 0, stack: 'summary-cloud', smooth: 0.35, showSymbol: false, data: cloudBands[key], lineStyle: { width: 0.5, color: CLOUD_COLORS[key] }, areaStyle: { opacity: 1, color: CLOUD_COLORS[key] } })),
        { name: '较晴朗', type: 'line', xAxisIndex: 0, yAxisIndex: 0, smooth: 0.35, showSymbol: false, data: clearerShare, lineStyle: { width: 1.8, color: '#0f172a' }, z: 10 },
        { name: '月降水量', type: 'line', xAxisIndex: 1, yAxisIndex: 1, smooth: 0.35, showSymbol: false, data: monthlySorted.map(item => item.precip), lineStyle: { width: 2.2, color: '#22c55e' }, areaStyle: { opacity: 0.26, color: '#22c55e' }, markPoint: { symbolSize: 42, label: { color: '#e2e8f0', formatter: (p: any) => `${p.value}mm` }, data: [{ type: 'max', name: '峰值降水' }] } },
        ...[...HUMIDITY_KEYS].reverse().map(key => ({ name: HUMIDITY_LABELS[key], type: 'line', xAxisIndex: 2, yAxisIndex: 2, stack: 'summary-humidity', smooth: 0.35, showSymbol: false, data: humidityBands[key], lineStyle: { width: 0.5, color: HUMIDITY_COLORS[key] }, areaStyle: { opacity: 1, color: HUMIDITY_COLORS[key] } })),
        { name: '闷热及以上', type: 'line', xAxisIndex: 2, yAxisIndex: 2, smooth: 0.35, showSymbol: false, data: muggyShare, lineStyle: { width: 1.8, color: '#0f172a' }, z: 10 },
        { name: '平均体感温度', type: 'line', xAxisIndex: 3, yAxisIndex: 3, smooth: 0.35, showSymbol: false, data: apparentTemps, lineStyle: { width: 2.4, color: '#f97316' }, areaStyle: { opacity: 0.28, color: '#fb923c' }, markArea: { silent: true, data: [
          [{ yAxis: tempFloor, itemStyle: { color: 'rgba(59,130,246,.12)' }, label: { show: true, color: '#93c5fd', formatter: '偏凉' } }, { yAxis: 18 }],
          [{ yAxis: 18, itemStyle: { color: 'rgba(245,158,11,.12)' }, label: { show: true, color: '#fde68a', formatter: '温和' } }, { yAxis: 27 }],
          [{ yAxis: 27, itemStyle: { color: 'rgba(239,68,68,.14)' }, label: { show: true, color: '#fca5a5', formatter: '热' } }, { yAxis: tempCeiling }],
        ] } },
        { name: '旅游指数', type: 'line', xAxisIndex: 4, yAxisIndex: 4, smooth: 0.35, showSymbol: false, data: tourismScores, lineStyle: { width: 2.4, color: '#14b8a6' }, areaStyle: { opacity: 0.28, color: '#14b8a6' }, markPoint: { symbolSize: 40, label: { color: '#e2e8f0', formatter: (p: any) => Number(p.value).toFixed(1) }, data: [{ type: 'max', name: '最佳' }, { type: 'min', name: '最低' }] } },
      ],
    });
  }, [monthlySorted]);

  if (!data || !monthlySorted.length) {
    return (
      <section className="rounded-[22px] border border-white/10 bg-white/[0.04] p-6 backdrop-blur-2xl sm:rounded-[28px]">
        <div className="flex items-center gap-3 text-sm text-slate-300">
          <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-cyan-400" />
          <span>正在加载气候数据…</span>
        </div>
      </section>
    );
  }

  const climateSummary = `${data.metadata.city} 年平均气温约 ${oneDecimal(data.yearly.avg_temp, '°C')}，平均体感温度约 ${oneDecimal(data.yearly.avg_apparent_temp ?? data.yearly.avg_temp, '°C')}；最热月份通常是 ${MONTHS[hottest]}，平均高温约 ${oneDecimal(monthlySorted[hottest].temp_max, '°C')}，最冷月份是 ${MONTHS[coldest]}，平均低温约 ${oneDecimal(monthlySorted[coldest].temp_min, '°C')}。`;
  const precipSummary = `年降水量约 ${oneDecimal(data.yearly.total_precip, ' mm')}，降水最多的月份是 ${MONTHS[wettest]}（${oneDecimal(monthlySorted[wettest].precip, ' mm')}），最少的月份是 ${MONTHS[driest]}。${MONTHS[selectedIndex]} 的降水概率约 ${oneDecimal(selected?.precip_probability, '%')}，月降水量约 ${oneDecimal(selected?.precip, ' mm')}。`;
  const cloudSummary = `云量最少的月份是 ${MONTHS[clearest]}，遮蔽云量约 ${oneDecimal(monthlySorted[clearest].opaque_cloud ?? monthlySorted[clearest].cloud, '%')}；云量最多的月份是 ${MONTHS[cloudiest]}，遮蔽云量约 ${oneDecimal(monthlySorted[cloudiest].opaque_cloud ?? monthlySorted[cloudiest].cloud, '%')}。`;
  const visitSummary = `按 8:00-21:00 的体感温度、云量和降水综合评分，最佳访问窗口为 ${bestTourismMonths}，峰值月份为 ${MONTHS[bestTourismMonth]}，旅游指数约 ${oneDecimal(monthlySorted[bestTourismMonth].tourism_score, ' / 10')}。`;

  const metrics = [
    { icon: Thermometer, label: '平均气温', value: oneDecimal(data.yearly.avg_temp, '°C'), color: 'text-sky-300' },
    { icon: Gauge, label: '平均体感', value: oneDecimal(data.yearly.avg_apparent_temp ?? data.yearly.avg_temp, '°C'), color: 'text-pink-300' },
    { icon: Droplets, label: '年降水量', value: oneDecimal(data.yearly.total_precip, ' mm'), color: 'text-cyan-300' },
    { icon: Umbrella, label: '峰值降水月', value: `${MONTHS[wettest]} · ${oneDecimal(monthlySorted[wettest].precip, ' mm')}`, color: 'text-blue-300' },
    { icon: Cloud, label: '平均云量', value: oneDecimal(data.yearly.avg_cloud, '%'), color: 'text-slate-200' },
    { icon: Sun, label: '平均晴朗率', value: oneDecimal(monthlySorted.reduce((s, m) => s + m.sunny_rate, 0) / monthlySorted.length, '%'), color: 'text-amber-300' },
    { icon: Droplets, label: '露点均值', value: oneDecimal(data.yearly.avg_dew_point, '°C'), color: 'text-emerald-300' },
    { icon: Wind, label: '平均风速', value: twoDecimal(data.yearly.avg_wind, ' m/s'), color: 'text-teal-300' },
    { icon: Sparkles, label: '旅游平均分', value: oneDecimal(tourismAvg, ' / 10'), color: 'text-teal-300' },
    { icon: Calendar, label: '最佳访问', value: data.yearly.best_time, color: 'text-emerald-200' },
  ];

  const selectedFacts = selected ? [
    ['均温', oneDecimal(selected.temp_avg, '°C')],
    ['平均高温', oneDecimal(selected.temp_max, '°C')],
    ['平均低温', oneDecimal(selected.temp_min, '°C')],
    ['体感温度', oneDecimal(selected.apparent_temp_avg ?? selected.temp_avg, '°C')],
    ['降水概率', oneDecimal(selected.precip_probability, '%')],
    ['降水量', oneDecimal(selected.precip, ' mm')],
    ['云量', oneDecimal(selected.cloud, '%')],
    ['湿度', oneDecimal(selected.humidity, '%')],
    ['露点', oneDecimal(selected.dew_point_avg, '°C')],
    ['风速', oneDecimal(selected.wind, ' m/s')],
    ['主导风向', selected.wind_dir_text || '—'],
    ['旅游指数', oneDecimal(selected.tourism_score, ' / 10')],
  ] : [];

  const seasonalExtremes = [
    ['最热月份', MONTHS[hottest]],
    ['最冷月份', MONTHS[coldest]],
    ['降水最多', MONTHS[wettest]],
    ['降水最少', MONTHS[driest]],
    ['最晴朗月', MONTHS[clearest]],
    ['最佳旅游月', MONTHS[bestTourismMonth]],
  ];

  return (
    <div className="min-w-0 space-y-4 sm:space-y-5">
      <section className="min-w-0 overflow-hidden rounded-[20px] border border-white/10 bg-white/[0.045] p-3.5 shadow-[0_18px_50px_rgba(0,0,0,.28)] backdrop-blur-2xl sm:rounded-[24px] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-300/90 tabular-nums">
            <span className="font-semibold text-white">{data.metadata.city}</span>
            <span className="text-slate-500">·</span>
            <span>WMO {data.metadata.wmo}</span>
            {data.metadata.lat != null && data.metadata.lon != null ? (
              <>
                <span className="text-slate-500">·</span>
                <span>{data.metadata.lat.toFixed(2)}°N, {data.metadata.lon.toFixed(2)}°E</span>
              </>
            ) : null}
            {data.metadata.elev != null ? (
              <>
                <span className="text-slate-500">·</span>
                <span>海拔 {data.metadata.elev.toFixed(0)} m</span>
              </>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            {data.yearly.climate_normal_period ? (
              <span className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-2.5 py-0.5 text-[11px] font-medium text-cyan-200 tabular-nums">
                {data.yearly.climate_normal_period} 常年值
              </span>
            ) : null}
            {onClose ? (
              <button
                type="button"
                onClick={onClose}
                className="rounded-full border border-white/10 bg-white/[0.06] p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                <X size={16} />
              </button>
            ) : null}
          </div>
        </div>

        <div className="mt-3.5">
          <div className="text-[11px] uppercase tracking-[0.2em] text-slate-400">年度文字摘要</div>
          <div className="mt-2 grid gap-2 text-[13px] leading-6 text-slate-300/95 sm:text-sm sm:leading-7 md:grid-cols-2 md:gap-x-6">
            <p>{climateSummary}</p>
            <p>{precipSummary}</p>
            <p>{cloudSummary}</p>
            <p>{visitSummary}</p>
          </div>
        </div>

        <div className="mt-4 grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-2.5 lg:grid-cols-5">
          {metrics.map(metric => (
            <div
              key={metric.label}
              className="min-w-0 rounded-2xl border border-white/[0.08] bg-slate-950/55 px-3 py-2.5 sm:px-3.5 sm:py-3"
            >
              <div className="flex items-center gap-1.5 text-slate-400">
                <metric.icon size={14} className={`shrink-0 ${metric.color}`} />
                <span className="truncate text-[11px] font-medium">{metric.label}</span>
              </div>
              <div className="mt-1.5 break-words text-[15px] font-bold leading-snug text-white tabular-nums sm:text-base">
                {metric.value}
              </div>
            </div>
          ))}
        </div>
      </section>

      <div id="sec-overview" className="section-anchor">
        <ChartCard
          eyebrow="0 · Annual overview"
          title="全年气候与旅游总览"
          note="从上到下依次汇总云量类别、月降水量、湿度舒适度、平均体感温度和旅游指数，使用同一月份轴快速查看全年季节变化。"
        >
          <div ref={summaryChartRef} className="h-[640px] w-full sm:h-[760px]" />
        </ChartCard>
      </div>

      <div id="sec-tourism" className="section-anchor grid gap-4 sm:gap-5 xl:grid-cols-[1.25fr_.75fr]">
        <ChartCard
          eyebrow="0b · Tourism score"
          title="旅游指数及组成"
          note="旅游指数按月汇总，填充区域为综合分；同时展示温度、云量、降水与沙滩/泳池分项。"
        >
          <div ref={tourismChartRef} className="h-[310px] w-full sm:h-[350px]" />
        </ChartCard>
        <section className="min-w-0 overflow-hidden rounded-[20px] border border-white/10 bg-white/[0.045] p-3.5 shadow-[0_18px_50px_rgba(0,0,0,.24)] backdrop-blur-2xl sm:rounded-[24px] sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] uppercase tracking-[0.2em] text-slate-400">Methodology</div>
              <h3 className="mt-0.5 text-base font-bold text-white sm:text-lg">旅游指数计算方法</h3>
            </div>
            <Compass size={18} className="shrink-0 text-teal-300" />
          </div>
          <div className="space-y-2.5 text-[13px] leading-6 text-slate-300/90 sm:text-sm sm:leading-7">
            <div className="rounded-xl border border-teal-400/20 bg-teal-400/[0.06] px-3 py-2 text-xs leading-6 text-slate-200 sm:text-[13px]">
              <span className="font-semibold text-teal-200">综合公式：</span>
              0.50 × 体感温度得分 + 0.25 × 云量得分 + 0.25 × 降水得分
            </div>
            <p>分析时段：每天 <span className="font-semibold text-white">08:00–21:00</span> 的小时数据，先算小时得分，再按月平均。</p>
            <p>温度得分按阈值线性插值：低于 10°C 为 0；18°C 为 9；24°C 为 10；27°C 为 9；32°C 及以上为 1。</p>
            <p>云量得分：完全晴朗 10，大部分晴朗约 9，阴天 1，中间线性下降。降水得分：无降水 10，微量降水约 9，≥1mm/h 为 0。</p>
            <div className="space-y-1 border-t border-white/10 pt-2.5 text-[11px] leading-5 text-slate-400 sm:text-xs">
              <p>数据源：{data.yearly.data_source || 'OneBuilding EPW/TMYx-CSWD 本地处理'}。</p>
              {data.yearly.climate_normal_period ? (
                <p>标准期：{data.yearly.climate_normal_period} · 温度源：{data.yearly.temperature_source} · 网格变量：{data.yearly.gridded_source}。</p>
              ) : null}
            </div>
          </div>
        </section>
      </div>

      <div id="sec-temp" className="section-anchor grid gap-4 sm:gap-5 xl:grid-cols-2">
        <ChartCard
          eyebrow="1 · Temperature"
          title="逐日平均高温 / 低温 / 体感"
          note="主曲线是1991–2020逐日气候常年值，经15日环形移动平均平滑；月份内部不再只有一个离散点。浅色区为当前选择月份。"
        >
          <div ref={tempChartRef} className="h-[280px] w-full sm:h-[320px]" />
        </ChartCard>
        <ChartCard
          eyebrow="1b · Typical-year hourly pattern"
          title="典型年一日内不同时段温度"
          note="这一张仍来自OneBuilding TMY的小时结构，仅用于观察日变化；它不是1991–2020多年平均，已与主气候常年曲线分开标注。"
        >
          <div ref={hourlyChartRef} className="h-[360px] w-full sm:h-[420px]" />
        </ChartCard>
      </div>

      <div id="sec-cloud-precip" className="section-anchor grid gap-4 sm:gap-5 xl:grid-cols-2">
        <ChartCard
          eyebrow="2 · Cloudiness"
          title="晴天至阴天的全年分布"
          note="云量按晴天0–20%、大部分晴天20–40%、部分多云40–60%、大部分多云60–80%、阴天80–100%五档展示。本站基于NASA POWER/MERRA-2 1991–2020逐日平均天空覆盖率分类，再按年内日期统计并作15日平滑；黑线为晴天至部分多云合计（云量<60%）。"
        >
          <div ref={cloudChartRef} className="h-[300px] w-full sm:h-[330px]" />
        </ChartCard>
        <ChartCard
          eyebrow="3 · Precipitation"
          title="31日滑动降水量与湿润日概率"
          note="蓝线为以年内每一天为中心的31日平均累计降水，绿线为日降水≥1 mm的多年概率，因此能显示月份内部的雨季转折。"
        >
          <div ref={precipChartRef} className="h-[285px] w-full sm:h-[330px]" />
        </ChartCard>
      </div>

      <div id="sec-humidity-wind" className="section-anchor grid gap-4 sm:gap-5 xl:grid-cols-2">
        <ChartCard
          eyebrow="4 · Humidity comfort"
          title="全年湿度舒适度分布"
          note="保持原有湿度图风格：依据典型年小时露点分成干燥、舒适、潮湿、闷热、闷热难受与极为难受六档，按月汇总后以平滑堆叠区域连接；黑线表示闷热及以上时段占比。"
        >
          <div ref={humidityChartRef} className="h-[310px] w-full sm:h-[350px]" />
        </ChartCard>
        <ChartCard
          eyebrow="5 · Wind"
          title="逐日平均风速"
          note="NASA POWER/MERRA-2 1991–2020年内逐日平均风速，经15日平滑；月度表仍给出典型年主导风向。"
        >
          <div ref={windChartRef} className="h-[280px] w-full sm:h-[350px]" />
        </ChartCard>
      </div>

      {dailyClimate.length === 365 ? (
        <div id="sec-solar" className="section-anchor">
          <ChartCard
            eyebrow="6 · Solar energy"
            title="逐日地表短波太阳能"
            note="NASA POWER 1991–2020日均地表短波辐射，单位为kWh/m²/日；与日照时数不同，但可更直接反映到达地面的太阳能季节变化。"
          >
            <div ref={solarChartRef} className="h-[270px] w-full sm:h-[330px]" />
          </ChartCard>
        </div>
      ) : null}

      <div id="sec-monthly" className="section-anchor grid gap-4 sm:gap-5 xl:grid-cols-[1.2fr_.8fr]">
        <section className="min-w-0 overflow-hidden rounded-[20px] border border-white/10 bg-white/[0.045] p-3.5 shadow-[0_18px_50px_rgba(0,0,0,.24)] backdrop-blur-2xl sm:rounded-[24px] sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] uppercase tracking-[0.2em] text-slate-400">Monthly spotlight</div>
              <h3 className="mt-0.5 text-base font-bold text-white sm:text-lg">{MONTHS[selectedIndex]} 气候细节</h3>
            </div>
            <div className="rounded-full border border-cyan-400/30 bg-cyan-400/15 px-2.5 py-0.5 text-xs font-medium text-cyan-200 tabular-nums">
              已高亮 {MONTHS[selectedIndex]}
            </div>
          </div>

          {onMonthChange ? (
            <div className="mb-4 rounded-2xl border border-white/[0.08] bg-slate-950/50 p-2.5 sm:p-3.5">
              <TimeSlider currentMonth={selectedMonth} onChange={onMonthChange} />
            </div>
          ) : null}

          <div className="grid min-w-0 grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-2.5">
            {selectedFacts.map(([k, v]) => (
              <div key={k} className="min-w-0 rounded-xl border border-white/[0.08] bg-slate-950/55 px-2.5 py-2 sm:rounded-2xl sm:px-3.5 sm:py-3">
                <div className="truncate text-[11px] text-slate-400">{k}</div>
                <div className="mt-1 truncate text-sm font-bold text-white tabular-nums sm:text-base">{v}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="min-w-0 overflow-hidden rounded-[20px] border border-white/10 bg-white/[0.045] p-3.5 shadow-[0_18px_50px_rgba(0,0,0,.24)] backdrop-blur-2xl sm:rounded-[24px] sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] uppercase tracking-[0.2em] text-slate-400">Season extremes & visit window</div>
              <h3 className="mt-0.5 text-base font-bold text-white sm:text-lg">季节极值与访问建议</h3>
            </div>
            <MapPin size={18} className="shrink-0 text-cyan-300" />
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-2">
            {seasonalExtremes.map(([label, val]) => (
              <div key={label} className="rounded-xl border border-white/[0.08] bg-slate-950/55 px-3 py-2">
                <div className="text-[11px] text-slate-400">{label}</div>
                <div className="mt-0.5 text-sm font-semibold text-white">{val}</div>
              </div>
            ))}
          </div>

          <div className="mt-3 rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.07] px-3.5 py-3">
            <div className="text-[11px] font-medium text-emerald-200">推荐访问窗口</div>
            <div className="mt-0.5 text-sm font-bold text-white sm:text-base">{data.yearly.best_time}</div>
          </div>

          <div className="mt-3 rounded-2xl border border-white/[0.08] bg-slate-950/55 px-3.5 py-3 text-[13px] leading-6 text-slate-300/95 sm:text-sm">
            {data.yearly.overview}
          </div>
        </section>
      </div>

      <section
        id="sec-table"
        className="section-anchor min-w-0 overflow-hidden rounded-[20px] border border-white/10 bg-white/[0.045] shadow-[0_18px_50px_rgba(0,0,0,.24)] backdrop-blur-2xl sm:rounded-[24px]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-3.5 py-3 sm:px-5 sm:py-4">
          <div>
            <div className="text-[11px] uppercase tracking-[0.2em] text-slate-400">Monthly table</div>
            <h3 className="mt-0.5 text-base font-bold text-white sm:text-lg">全年月度数据表</h3>
          </div>
          <div className="inline-flex items-center gap-1 text-[11px] text-slate-400 sm:text-xs">
            <span>点击行切换高亮月</span>
            <span className="sm:hidden">· 左右滑动</span>
            <ChevronRight size={13} className="sm:hidden" />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[940px] border-collapse text-left text-xs sm:text-sm">
            <thead className="bg-[#060d1c] text-slate-300">
              <tr>
                {['月份', '均温', '高温', '低温', '体感', '降水概率', '降水量', '湿度', '露点', '云量', '晴朗率', '风速', '风向', '旅游指数', '沙滩/泳池'].map((head, index) => (
                  <th
                    key={head}
                    className={`whitespace-nowrap px-3 py-2.5 font-medium sm:px-3.5 sm:py-3 ${
                      index === 0 ? 'sticky left-0 z-10 border-r border-white/10 bg-[#060d1c] shadow-[4px_0_12px_rgba(0,0,0,.45)]' : ''
                    }`}
                  >
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {monthlySorted.map((item, idx) => {
                const isSelected = idx === selectedIndex;
                return (
                  <tr
                    key={item.month}
                    onClick={() => onMonthChange?.(item.month)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-cyan-400/15 text-white'
                        : 'border-t border-white/[0.06] text-slate-200 hover:bg-white/[0.04]'
                    }`}
                  >
                    <td
                      className={`sticky left-0 z-10 whitespace-nowrap border-r border-white/10 px-3 py-2.5 font-semibold text-white shadow-[4px_0_12px_rgba(0,0,0,.45)] sm:px-3.5 sm:py-3 ${
                        isSelected ? 'bg-[#0b2a3c]' : 'bg-[#071022]'
                      }`}
                    >
                      {MONTHS[idx]}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 sm:px-3.5 sm:py-3">{oneDecimal(item.temp_avg, '°C')}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 sm:px-3.5 sm:py-3">{oneDecimal(item.temp_max, '°C')}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 sm:px-3.5 sm:py-3">{oneDecimal(item.temp_min, '°C')}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 sm:px-3.5 sm:py-3">{oneDecimal(item.apparent_temp_avg ?? item.temp_avg, '°C')}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 sm:px-3.5 sm:py-3">{oneDecimal(item.precip_probability, '%')}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 sm:px-3.5 sm:py-3">{oneDecimal(item.precip, ' mm')}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 sm:px-3.5 sm:py-3">{oneDecimal(item.humidity, '%')}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 sm:px-3.5 sm:py-3">{oneDecimal(item.dew_point_avg, '°C')}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 sm:px-3.5 sm:py-3">{oneDecimal(item.cloud, '%')}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 sm:px-3.5 sm:py-3">{oneDecimal(item.sunny_rate, '%')}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 sm:px-3.5 sm:py-3">{oneDecimal(item.wind, ' m/s')}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 sm:px-3.5 sm:py-3">{item.wind_dir_text || '—'}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 font-medium text-teal-200 sm:px-3.5 sm:py-3">{oneDecimal(item.tourism_score, '')}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 sm:px-3.5 sm:py-3">{oneDecimal(item.beach_score, '')}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

function ChartCard({ eyebrow, title, note, children }: { eyebrow: string; title: string; note: string; children: React.ReactNode }) {
  return (
    <section className="min-w-0 overflow-hidden rounded-[20px] border border-white/10 bg-white/[0.045] px-2.5 py-3.5 shadow-[0_18px_50px_rgba(0,0,0,.24)] backdrop-blur-2xl sm:rounded-[24px] sm:p-5">
      <div className="mb-2.5 px-1 sm:mb-3 sm:px-0">
        <div className="text-[10px] uppercase tracking-[0.2em] text-slate-400 sm:text-[11px]">{eyebrow}</div>
        <h3 className="mt-0.5 break-words text-base font-bold text-white sm:text-lg">{title}</h3>
      </div>
      {children}
      <p className="mt-2.5 px-1 text-[12px] leading-relaxed text-slate-400 sm:mt-3 sm:px-0">{note}</p>
    </section>
  );
}

export default ClimateDashboard;
