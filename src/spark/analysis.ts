import {
  CLOUD_KEYS,
  DAYS_IN_MONTH,
  HUMIDITY_KEYS,
  MONTH_START,
  argMax,
  argMin,
  mean,
  monthlyToDaily,
  longestRun,
  normalizeBands,
  percentile,
  round,
  type MonthData,
  type Run,
  type StationData,
  type DailyClimateData,
} from './climate';

export interface MonthRow extends MonthData {
  month: number; // 1-12
  tourism: number;
  beach: number;
  clearer: number; // % 晴朗/大部晴朗/局部多云
  cloudier: number; // % 大部多云/阴天
  muggy: number; // % 闷热及以上
  muggyDays: number;
  solarDaily: number; // kWh/m²/日（由逐日数据月均）
  cloudBands: number[];
  humidityBands: number[];
}

export interface Analysis {
  daily: DailyClimateData[];
  dates: string[];
  months: MonthRow[];
  // 气温
  hotThreshold: number;
  coldThreshold: number;
  hotRun: Run | null;
  coldRun: Run | null;
  hottestMonth: number;
  coldestMonth: number;
  minLow: number;
  maxHigh: number;
  // 云量
  dailyCloud: Record<string, number[]> | null;
  dailyClearer: number[];
  clearerThreshold: number;
  clearerRun: Run | null;
  cloudierRun: Run | null;
  clearestMonth: number;
  cloudiestMonth: number;
  // 降水
  wetThreshold: number;
  wetRun: Run | null;
  dryRun: Run | null;
  mostWetDaysMonth: number;
  fewestWetDaysMonth: number;
  rainThreshold: number;
  rainyRun: Run | null;
  rainlessRun: Run | null;
  wettestMonth: number;
  driestMonth: number;
  // 湿度
  dailyHumidity: number[][]; // 按 HUMIDITY_KEYS 顺序
  dailyMuggy: number[];
  muggyThreshold: number;
  muggyRun: Run | null;
  muggiestMonth: number;
  // 风
  windThreshold: number;
  windyRun: Run | null;
  calmRun: Run | null;
  windiestMonth: number;
  calmestMonth: number;
  // 旅游
  dailyTourism: number[];
  dailyBeach: number[];
  tourismThreshold: number;
  bestTourismMonth: number;
  // 太阳能
  solarThreshold: number;
  brightRun: Run | null;
  darkRun: Run | null;
  brightestMonth: number;
  darkestMonth: number;
}

function fallbackTourism(item: MonthData) {
  const temp = Number(item.apparent_temp_avg ?? item.temp_avg);
  const cloud = Number(item.opaque_cloud ?? item.cloud);
  const cloudPct = cloud <= 10 ? cloud * 10 : cloud;
  const precipProb = Number(item.precip_probability ?? 0);
  const tempScore = Math.max(0, Math.min(10, 10 - (Math.abs(temp - 23) / 14) * 10));
  const cloudScore = Math.max(1, 10 - (cloudPct / 100) * 9);
  const precipScore = Math.max(0, 10 - (precipProb / 100) * 10);
  return round(0.5 * tempScore + 0.25 * cloudScore + 0.25 * precipScore, 1);
}

export function analyze(data: StationData): Analysis | null {
  const daily = data.daily_climatology || [];
  if (daily.length !== 365) return null;
  const dates = daily.map(d => d.date);

  const monthsBase = Object.entries(data.monthly)
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([m, v]) => ({ ...v, month: Number(m) }));
  if (monthsBase.length !== 12) return null;

  const months: MonthRow[] = monthsBase.map((item, i) => {
    const cloudBands = normalizeBands(item, CLOUD_KEYS, 'cloud_categories');
    const humidityBands = normalizeBands(item, HUMIDITY_KEYS, 'humidity_comfort');
    const muggy = humidityBands[3] + humidityBands[4] + humidityBands[5];
    const slice = daily.slice(MONTH_START[i], MONTH_START[i] + DAYS_IN_MONTH[i]);
    return {
      ...item,
      tourism: item.tourism_score ?? fallbackTourism(item),
      beach: item.beach_score ?? 0,
      clearer: cloudBands[0] + cloudBands[1] + cloudBands[2],
      cloudier: cloudBands[3] + cloudBands[4],
      muggy,
      muggyDays: (muggy / 100) * DAYS_IN_MONTH[i],
      solarDaily: mean(slice.map(d => d.solar_kwh)),
      cloudBands,
      humidityBands,
    };
  });

  // 气温：按逐日高温的上 / 下四分位定义热季、冷季
  const highs = daily.map(d => d.temp_max);
  const hotThreshold = Math.round(percentile(highs, 0.75));
  const coldThreshold = Math.round(percentile(highs, 0.25));
  const hotRun = longestRun(highs, v => v >= hotThreshold);
  const coldRun = longestRun(highs, v => v <= coldThreshold);

  // 云量
  let dailyCloud: Record<string, number[]> | null = null;
  const src = data.cloud_category_climatology;
  if (src) {
    const parsed = Object.fromEntries(CLOUD_KEYS.map(k => [k, String(src[k] || '').split(',').map(Number)]));
    if (CLOUD_KEYS.every(k => parsed[k].length === 365 && parsed[k].every(Number.isFinite))) dailyCloud = parsed;
  }
  const dailyClearer = dailyCloud
    ? daily.map((_, i) => dailyCloud![CLOUD_KEYS[0]][i] + dailyCloud![CLOUD_KEYS[1]][i] + dailyCloud![CLOUD_KEYS[2]][i])
    : monthlyToDaily(months.map(m => m.clearer));
  const clearerThreshold = round(mean(dailyClearer), 0);
  const clearerRun = longestRun(dailyClearer, v => v >= clearerThreshold);
  const cloudierRun = longestRun(dailyClearer, v => v < clearerThreshold);

  // 降水
  const wet = daily.map(d => d.wet_probability);
  const wetThreshold = Math.round(mean(wet));
  const wetRun = longestRun(wet, v => v >= wetThreshold);
  const dryRun = longestRun(wet, v => v < wetThreshold);
  const rain = daily.map(d => d.precip_31d);
  const rainThreshold = 13;
  const rainyRun = longestRun(rain, v => v >= rainThreshold);
  const rainlessRun = longestRun(rain, v => v < rainThreshold);

  // 湿度（逐月分级 → 逐日插值）
  const dailyHumidity = HUMIDITY_KEYS.map((_, k) => monthlyToDaily(months.map(m => m.humidityBands[k])));
  const dailyMuggy = daily.map((_, i) => dailyHumidity[3][i] + dailyHumidity[4][i] + dailyHumidity[5][i]);
  const muggyMax = Math.max(...dailyMuggy);
  const muggyMin = Math.min(...dailyMuggy);
  const muggyThreshold = Math.round((muggyMax + muggyMin) / 2);
  const muggyRun = muggyMax >= 5 ? longestRun(dailyMuggy, v => v >= muggyThreshold) : null;

  // 风
  const wind = daily.map(d => d.wind);
  const windThreshold = round(mean(wind), 1);
  const windyRun = longestRun(wind, v => v >= windThreshold);
  const calmRun = longestRun(wind, v => v < windThreshold);

  // 旅游
  const dailyTourism = monthlyToDaily(months.map(m => m.tourism));
  const dailyBeach = monthlyToDaily(months.map(m => m.beach));
  const tourismThreshold = round(percentile(dailyTourism, 0.75), 1);

  // 太阳能
  const solar = daily.map(d => d.solar_kwh);
  const solarThreshold = round(mean(solar), 1);
  const brightRun = longestRun(solar, v => v >= solarThreshold);
  const darkRun = longestRun(solar, v => v < solarThreshold);

  return {
    daily,
    dates,
    months,
    hotThreshold,
    coldThreshold,
    hotRun,
    coldRun,
    hottestMonth: argMax(months.map(m => m.temp_max)),
    coldestMonth: argMin(months.map(m => m.temp_min)),
    minLow: Math.min(...daily.map(d => d.temp_min)),
    maxHigh: Math.max(...highs),
    dailyCloud,
    dailyClearer,
    clearerThreshold,
    clearerRun,
    cloudierRun,
    clearestMonth: argMax(months.map(m => m.clearer)),
    cloudiestMonth: argMax(months.map(m => m.cloudier)),
    wetThreshold,
    wetRun,
    dryRun,
    mostWetDaysMonth: argMax(months.map(m => m.precip_days ?? 0)),
    fewestWetDaysMonth: argMin(months.map(m => m.precip_days ?? 0)),
    rainThreshold,
    rainyRun,
    rainlessRun,
    wettestMonth: argMax(months.map(m => m.precip)),
    driestMonth: argMin(months.map(m => m.precip)),
    dailyHumidity,
    dailyMuggy,
    muggyThreshold,
    muggyRun,
    muggiestMonth: argMax(months.map(m => m.muggy)),
    windThreshold,
    windyRun,
    calmRun,
    windiestMonth: argMax(months.map(m => m.wind)),
    calmestMonth: argMin(months.map(m => m.wind)),
    dailyTourism,
    dailyBeach,
    tourismThreshold,
    bestTourismMonth: argMax(months.map(m => m.tourism)),
    solarThreshold,
    brightRun,
    darkRun,
    brightestMonth: argMax(months.map(m => m.solarDaily)),
    darkestMonth: argMin(months.map(m => m.solarDaily)),
  };
}
