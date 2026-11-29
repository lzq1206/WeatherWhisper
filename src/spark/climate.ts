/**
 * 年鉴版（新界面）使用的数据类型与纯计算工具。
 * 所有派生指标都只基于仓库中已有的 JSON 数据（逐日常年值 / 逐月统计 / 月×小时矩阵），不引入新数据。
 */

export interface CategoryPct {
  label: string;
  pct: number;
}

export interface MonthData {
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

export interface HourData {
  temp?: number;
  apparent_temp?: number;
  humidity?: number;
  dew_point?: number;
  cloud?: number;
  wind?: number;
  precip?: number;
  tourism_score?: number;
}

export interface DailyClimateData {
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

export interface StationData {
  metadata: {
    city: string;
    state?: string;
    country?: string;
    wmo: string;
    lat?: number;
    lon?: number;
    elev?: number;
    city_short_zh?: string;
    province?: string;
    admin_level?: string;
    source_station_city?: string;
    source_station_wmo?: string;
    station_match_quality?: string;
  };
  yearly: {
    avg_temp: number;
    total_precip: number;
    avg_humidity: number;
    avg_wind: number;
    total_solar: number;
    avg_cloud: number;
    avg_apparent_temp?: number;
    avg_dew_point?: number;
    best_time: string;
    best_tourism_months?: string;
    tourism_score_avg?: number;
    beach_score_avg?: number;
    tourism_peak_month?: number | null;
    overview: string;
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

export const MONTHS = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];
export const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export const MONTH_START = DAYS_IN_MONTH.reduce<number[]>((acc, _d, i) => {
  acc.push(i === 0 ? 0 : acc[i - 1] + DAYS_IN_MONTH[i - 1]);
  return acc;
}, []);

export const CLOUD_KEYS = ['clear', 'mostly_clear', 'partly_cloudy', 'mostly_cloudy', 'overcast'] as const;
export const CLOUD_LABELS: Record<string, string> = {
  clear: '晴朗',
  mostly_clear: '大部晴朗',
  partly_cloudy: '局部多云',
  mostly_cloudy: '大部多云',
  overcast: '阴天',
};
export const CLOUD_COLORS: Record<string, string> = {
  clear: '#7ea9e9',
  mostly_clear: '#a6c3ee',
  partly_cloudy: '#c8d4e6',
  mostly_cloudy: '#a9b2c1',
  overcast: '#8c96a7',
};

export const HUMIDITY_KEYS = ['dry', 'comfortable', 'humid', 'muggy', 'oppressive', 'miserable'] as const;
export const HUMIDITY_LABELS: Record<string, string> = {
  dry: '干爽',
  comfortable: '舒适',
  humid: '潮湿',
  muggy: '闷热',
  oppressive: '闷热难受',
  miserable: '极度难受',
};
export const HUMIDITY_COLORS: Record<string, string> = {
  dry: '#e7f0f3',
  comfortable: '#cdedbf',
  humid: '#fbf3a3',
  muggy: '#ffc29a',
  oppressive: '#ff6fb3',
  miserable: '#ff5a3d',
};
/** 露点分级阈值（°C），与 methodology.humidity_categories 一致 */
export const HUMIDITY_THRESHOLDS = [13, 16, 18, 21, 24];

export interface TempBand {
  key: string;
  label: string;
  color: string;
  tint: string;
  max: number; // 上限（不含）
}

/** 温度感受分级（°C） */
export const TEMP_BANDS: TempBand[] = [
  { key: 'frigid', label: '严寒', color: '#5b8fa8', tint: '#d5e5ec', max: -9 },
  { key: 'freezing', label: '冰冻', color: '#86c0d4', tint: '#dff0f5', max: 0 },
  { key: 'very_cold', label: '很冷', color: '#5f8f61', tint: '#d3e3d3', max: 7 },
  { key: 'cold', label: '冷', color: '#79a96b', tint: '#dcebd6', max: 13 },
  { key: 'cool', label: '凉爽', color: '#9cc785', tint: '#e5f1dc', max: 18 },
  { key: 'comfortable', label: '舒适', color: '#e5c56f', tint: '#f8edcc', max: 24 },
  { key: 'warm', label: '温暖', color: '#d0816a', tint: '#f4dbd2', max: 29 },
  { key: 'hot', label: '炎热', color: '#b75a5a', tint: '#ecd0d0', max: 35 },
  { key: 'sweltering', label: '酷热', color: '#8e3b3b', tint: '#e2c4c4', max: Infinity },
];

export function tempBand(value: number): TempBand {
  return TEMP_BANDS.find(band => value < band.max) ?? TEMP_BANDS[TEMP_BANDS.length - 1];
}

export function fmt(value: number | null | undefined, digits = 1, suffix = '') {
  if (value == null || !Number.isFinite(Number(value))) return '—';
  return `${Number(value).toFixed(digits)}${suffix}`;
}

export function round(value: number, digits = 0) {
  const k = 10 ** digits;
  return Math.round(value * k) / k;
}

export function mean(values: number[]) {
  return values.length ? values.reduce((s, v) => s + v, 0) / values.length : 0;
}

export function percentile(values: number[], p: number) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const pos = (sorted.length - 1) * p;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

export function argMax(values: number[]) {
  return values.reduce((best, v, i) => (v > values[best] ? i : best), 0);
}

export function argMin(values: number[]) {
  return values.reduce((best, v, i) => (v < values[best] ? i : best), 0);
}

/** 逐日索引（0-364）→ “7月16日” */
export function dayLabel(index: number) {
  const i = ((index % 365) + 365) % 365;
  let m = 0;
  while (m < 11 && i >= MONTH_START[m + 1]) m += 1;
  return `${m + 1}月${i - MONTH_START[m] + 1}日`;
}

/** "MM-DD" → 逐日索引 */
export function dateToIndex(date: string) {
  const m = Number(date.slice(0, 2));
  const d = Number(date.slice(3, 5));
  return MONTH_START[m - 1] + d - 1;
}

export function monthOfIndex(index: number) {
  let m = 0;
  while (m < 11 && index >= MONTH_START[m + 1]) m += 1;
  return m;
}

/** 将 12 个月值按月中位置做环形线性插值，得到 365 天平滑曲线（仅用于可视化过渡）。 */
export function monthlyToDaily(values: number[]): number[] {
  const centers = DAYS_IN_MONTH.map((d, i) => MONTH_START[i] + (d - 1) / 2);
  const out: number[] = [];
  for (let day = 0; day < 365; day += 1) {
    let j = centers.findIndex(c => c > day);
    let left: number;
    let right: number;
    let cl: number;
    let cr: number;
    if (j === -1) {
      left = 11; right = 0; cl = centers[11]; cr = centers[0] + 365;
    } else if (j === 0) {
      left = 11; right = 0; cl = centers[11] - 365; cr = centers[0];
    } else {
      left = j - 1; right = j; cl = centers[j - 1]; cr = centers[j];
    }
    const t = (day - cl) / (cr - cl);
    out.push(values[left] + (values[right] - values[left]) * t);
  }
  return out;
}

export interface Run {
  start: number;
  end: number; // 含
  length: number;
  all?: boolean;
}

/** 在 365 天环形序列上找满足条件的最长连续区间。 */
export function longestRun(values: number[], predicate: (v: number) => boolean): Run | null {
  const n = values.length;
  const flags = values.map(predicate);
  if (flags.every(Boolean)) return { start: 0, end: n - 1, length: n, all: true };
  if (!flags.some(Boolean)) return null;
  const firstFalse = flags.indexOf(false);
  let best: Run | null = null;
  let runStart = -1;
  for (let k = 1; k <= n; k += 1) {
    const i = (firstFalse + k) % n;
    if (flags[i]) {
      if (runStart < 0) runStart = i;
    } else if (runStart >= 0) {
      const end = (i - 1 + n) % n;
      const length = ((end - runStart + n) % n) + 1;
      if (!best || length > best.length) best = { start: runStart, end, length };
      runStart = -1;
    }
  }
  return best;
}

/** 将环形区间拆成不跨年的片段，便于在图表上绘制。 */
export function runSegments(run: Run | null): [number, number][] {
  if (!run) return [];
  if (run.start <= run.end) return [[run.start, run.end]];
  return [[run.start, 364], [0, run.end]];
}

export function runMonths(run: Run | null) {
  return run ? (run.length / 30.42).toFixed(1) : '0';
}

export function runText(run: Run | null) {
  if (!run) return '—';
  if (run.all) return '全年';
  return `${dayLabel(run.start)} – ${dayLabel(run.end)}`;
}

export function niceRange(values: number[], step: number, pad = 0): [number, number] {
  const lo = Math.min(...values) - pad;
  const hi = Math.max(...values) + pad;
  return [Math.floor(lo / step) * step, Math.ceil(hi / step) * step];
}

export function niceStep(span: number, targetTicks = 6) {
  const raw = span / targetTicks;
  const pow = 10 ** Math.floor(Math.log10(raw || 1));
  const n = raw / pow;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return step * pow;
}

export function normalizeBands(item: MonthData | undefined, keys: readonly string[], field: 'cloud_categories' | 'humidity_comfort') {
  const src = item?.[field];
  const raw = keys.map(k => Number(src?.[k]?.pct ?? 0));
  const total = raw.reduce((s, v) => s + v, 0);
  return raw.map(v => (total > 0 ? (v * 100) / total : 0));
}

export const WIND_DIR_ZH = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];
