import type { Analysis } from './analysis';
import {
  CLOUD_COLORS,
  CLOUD_KEYS,
  CLOUD_LABELS,
  HUMIDITY_COLORS,
  HUMIDITY_KEYS,
  HUMIDITY_LABELS,
  MONTH_START,
  TEMP_BANDS,
  argMax,
  argMin,
  dateToIndex,
  dayLabel,
  monthlyToDaily,
  niceRange,
  niceStep,
  runSegments,
  tempBand,
  type HourData,
  type Run,
} from './climate';

/* eslint-disable @typescript-eslint/no-explicit-any */

export const FONT = "Manrope, 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Noto Sans CJK SC', system-ui, sans-serif";
const AXIS_TEXT = '#6b7280';
const MONTH_TEXT = '#2f5fb3';
const GRID_LINE = '#e5e9f0';
const ANNOT = '#2449a8';
const SELECT = '#b7791f';

export interface ChartCtx {
  a: Analysis;
  compact: boolean;
  selectedMonth: number;
}

const r1 = (v: number) => Math.round(v * 10) / 10;

function isMonthStart(_i: number, v: string) {
  return v.endsWith('-01');
}

function xDaily(dates: string[], compact: boolean, extra: Record<string, any> = {}) {
  return {
    type: 'category',
    data: dates,
    boundaryGap: false,
    axisTick: { show: false },
    axisLine: { show: true, lineStyle: { color: '#cbd5e1' } },
    axisLabel: {
      interval: 0,
      color: MONTH_TEXT,
      fontSize: compact ? 10.5 : 12,
      fontFamily: FONT,
      formatter: (v: string) => (v.endsWith('-16') ? `${Number(v.slice(0, 2))}月` : ''),
    },
    splitLine: { show: true, interval: isMonthStart, lineStyle: { color: GRID_LINE } },
    ...extra,
  };
}

function yValue(min: number, max: number, interval: number, formatter: (v: number) => string, extra: Record<string, any> = {}) {
  return {
    type: 'value',
    min,
    max,
    interval,
    axisLine: { show: false },
    axisTick: { show: false },
    axisLabel: { color: AXIS_TEXT, fontSize: 11, fontFamily: FONT, formatter },
    splitLine: { lineStyle: { color: GRID_LINE } },
    ...extra,
  };
}

function tooltip(formatter: (params: any[]) => string) {
  return {
    trigger: 'axis',
    confine: true,
    backgroundColor: 'rgba(255,255,255,.97)',
    borderColor: '#dbe2ea',
    borderWidth: 1,
    padding: [8, 10],
    textStyle: { color: '#0f172a', fontSize: 12, fontFamily: FONT },
    extraCssText: 'box-shadow:0 8px 24px rgba(15,23,42,.12);border-radius:10px;',
    axisPointer: { type: 'line', lineStyle: { color: '#94a3b8', width: 1 } },
    formatter: (params: any) => formatter(Array.isArray(params) ? params : [params]),
  };
}

function row(marker: string, label: string, value: string) {
  return `<div style="display:flex;justify-content:space-between;gap:14px;line-height:1.55"><span>${marker}${label}</span><b>${value}</b></div>`;
}

function dot(color: string) {
  return `<span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${color};margin-right:6px"></span>`;
}

function head(params: any[]) {
  const date = params[0]?.axisValue ?? params[0]?.name;
  return `<div style="font-weight:700;margin-bottom:4px">${typeof date === 'string' && date.length === 5 ? dayLabel(dateToIndex(date)) : date}</div>`;
}

const markPointBase = {
  symbol: 'circle',
  symbolSize: 5,
  silent: true,
  itemStyle: { color: '#111827' },
  label: {
    show: true,
    color: ANNOT,
    fontSize: 11,
    lineHeight: 13,
    fontFamily: FONT,
    textBorderColor: '#fff',
    textBorderWidth: 3,
    distance: 5,
  },
};

function pt(dates: string[], i: number, value: number, text: string, position: string = 'top') {
  return { coord: [dates[i], value], value, label: { formatter: text, position } };
}

function selectedLine(ctx: ChartCtx, dates: string[]) {
  const idx = MONTH_START[ctx.selectedMonth - 1] + 14;
  return {
    xAxis: dates[idx],
    lineStyle: { color: SELECT, width: 2, type: 'solid' },
    label: {
      show: true,
      position: 'start',
      formatter: `${ctx.selectedMonth}月`,
      color: '#fff',
      backgroundColor: SELECT,
      borderRadius: 8,
      padding: [2, 6],
      fontSize: 10.5,
      fontWeight: 700,
      distance: ctx.compact ? 22 : 24,
    },
  };
}

function markLines(data: any[]) {
  return { silent: true, symbol: 'none', animation: false, data };
}

/** 顶部季节标签条（独立小网格）+ 主图淡色背景 */
interface SeasonBand {
  run: Run | null;
  label: string;
  bg: string;
  fg: string;
  tint: string;
}

function seasonHeader(dates: string[], bands: SeasonBand[], compact: boolean) {
  const areas: any[] = [];
  bands.forEach(band => {
    if (!band.run || band.run.all) return;
    runSegments(band.run).forEach(([s, e]) => {
      areas.push([
        {
          xAxis: dates[s],
          itemStyle: { color: band.bg },
          label: { show: e - s >= (compact ? 34 : 22), position: 'inside', formatter: band.label, color: band.fg, fontWeight: 700, fontSize: compact ? 11 : 12, fontFamily: FONT },
        },
        { xAxis: dates[e] },
      ]);
    });
  });
  return areas;
}

function seasonTint(dates: string[], bands: SeasonBand[]) {
  const areas: any[] = [];
  bands.forEach(band => {
    if (!band.run || band.run.all) return;
    runSegments(band.run).forEach(([s, e]) => {
      areas.push([{ xAxis: dates[s], itemStyle: { color: band.tint } }, { xAxis: dates[e] }]);
    });
  });
  return areas;
}

/** 构建“标签条 + 主图”双网格骨架 */
function frame(ctx: ChartCtx, opts: {
  bands: SeasonBand[];
  yMin: number;
  yMax: number;
  yStep: number;
  yFmt: (v: number) => string;
  rightInverse?: boolean;
  leftPad?: number;
}) {
  const { compact, a } = ctx;
  const hasHeader = opts.bands.some(b => b.run && !b.run.all);
  const left = opts.leftPad ?? (compact ? 40 : 52);
  const right = compact ? 10 : 52;
  const headerTop = 6;
  const mainTop = hasHeader ? 36 : 12;
  const bottom = compact ? 50 : 54;
  const grid = [
    { left, right, top: mainTop, bottom },
    { left, right, top: headerTop, height: 22 },
  ];
  const xAxis = [
    xDaily(a.dates, compact),
    { type: 'category', gridIndex: 1, data: a.dates, boundaryGap: false, show: false },
  ];
  const yAxis: any[] = [
    yValue(opts.yMin, opts.yMax, opts.yStep, opts.yFmt),
    { type: 'value', gridIndex: 1, min: 0, max: 1, show: false },
  ];
  if (!compact) {
    yAxis.push(yValue(opts.rightInverse ? opts.yMin : opts.yMin, opts.yMax, opts.yStep, opts.rightInverse ? (v: number) => opts.yFmt(opts.yMax - v + opts.yMin) : opts.yFmt, { position: 'right', splitLine: { show: false } }));
  }
  const headerSeries = {
    name: '_header',
    type: 'line',
    xAxisIndex: 1,
    yAxisIndex: 1,
    data: a.dates.map(() => null),
    silent: true,
    symbol: 'none',
    lineStyle: { opacity: 0 },
    tooltip: { show: false },
    markArea: { silent: true, data: seasonHeader(a.dates, opts.bands, compact) },
  };
  const tintSeries = {
    name: '_tint',
    type: 'line',
    data: a.dates.map(() => null),
    silent: true,
    symbol: 'none',
    lineStyle: { opacity: 0 },
    markArea: { silent: true, data: seasonTint(a.dates, opts.bands) },
    markLine: markLines([selectedLine(ctx, a.dates)]),
    z: 1,
  };
  return { grid, xAxis, yAxis, headerSeries, tintSeries, hasHeader };
}

function visibleParams(params: any[]) {
  return params.filter(p => !String(p.seriesName).startsWith('_'));
}

/* ---------------------------------------------------------------- 摘要多带图 */

function contiguousBands(values: number[]) {
  const segs: { s: number; e: number; band: (typeof TEMP_BANDS)[number] }[] = [];
  values.forEach((v, i) => {
    const band = tempBand(v);
    const last = segs[segs.length - 1];
    if (last && last.band.key === band.key) last.e = i;
    else segs.push({ s: i, e: i, band });
  });
  return segs;
}

export function summaryOption(ctx: ChartCtx) {
  const { a, compact } = ctx;
  const d = a.dates;
  const left = compact ? 6 : 16;
  const right = compact ? 6 : 16;
  const tops = compact ? [6, 74, 126, 186, 216] : [8, 84, 142, 206, 238];
  const heights = compact ? [60, 44, 52, 22, 46] : [68, 50, 56, 24, 52];
  const grid = tops.map((top, i) => ({ left, right, top, height: heights[i] }));
  const xAxis = tops.map((_t, i) => xDaily(d, compact, {
    gridIndex: i,
    axisLabel: i === 4 ? xDaily(d, compact).axisLabel : { show: false },
    axisLine: { show: true, lineStyle: { color: i === 3 ? 'transparent' : '#475569', width: 1 } },
  }));
  const rain = a.daily.map(x => x.precip_31d);
  const rainMax = Math.max(...rain) * 1.35 || 1;
  const yAxis = [
    { type: 'value', gridIndex: 0, min: 0, max: 100, show: false },
    { type: 'value', gridIndex: 1, min: 0, max: rainMax * 1.15, show: false },
    { type: 'value', gridIndex: 2, min: 0, max: 100, show: false },
    { type: 'value', gridIndex: 3, min: 0, max: 1, show: false },
    { type: 'value', gridIndex: 4, min: 0, max: 12.5, show: false },
  ];
  const cloud = a.dailyCloud
    ? CLOUD_KEYS.map(k => a.dailyCloud![k])
    : CLOUD_KEYS.map((_k, i) => monthlyToDaily(a.months.map(m => m.cloudBands[i])));
  const clearMaxI = argMax(a.dailyClearer);
  const clearMinI = argMin(a.dailyClearer);
  const rainMaxI = argMax(rain);
  const muggyMaxI = argMax(a.dailyMuggy);
  const tourMaxI = argMax(a.dailyTourism);
  const temps = a.daily.map(x => x.temp_avg);
  const segs = contiguousBands(temps);
  const sel = selectedLine(ctx, d);
  const selNoLabel = { ...sel, label: { show: false } };
  const lineLabel = { ...markPointBase.label, color: '#111827', fontSize: compact ? 10.5 : 12 };

  const series: any[] = [
    ...CLOUD_KEYS.map((k, i) => ({
      name: CLOUD_LABELS[k], type: 'line', xAxisIndex: 0, yAxisIndex: 0, stack: 'cloud', symbol: 'none', smooth: 0.2,
      data: cloud[i].map(r1), lineStyle: { width: 0 }, areaStyle: { color: CLOUD_COLORS[k], opacity: 1 }, silent: true,
      ...(i === 0 ? { markLine: markLines([selNoLabel]) } : {}),
    })),
    {
      name: '较晴朗', type: 'line', xAxisIndex: 0, yAxisIndex: 0, symbol: 'none', smooth: 0.2, data: a.dailyClearer.map(r1),
      lineStyle: { width: 1, color: '#1f2937' },
      markPoint: {
        ...markPointBase, label: lineLabel,
        data: [
          { ...pt(d, clearMaxI, a.dailyClearer[clearMaxI], `${Math.round(a.dailyClearer[clearMaxI])}%`, a.dailyClearer[clearMaxI] > 76 ? 'bottom' : 'top') },
          { ...pt(d, clearMinI, a.dailyClearer[clearMinI], `${Math.round(a.dailyClearer[clearMinI])}%`, a.dailyClearer[clearMinI] < 24 ? 'top' : 'bottom') },
          { coord: [d[14], 12], symbol: 'none', label: { formatter: '晴朗', color: 'rgba(255,255,255,.95)', textBorderWidth: 0, position: 'inside' } },
          { coord: [d[182], 92], symbol: 'none', label: { formatter: '阴天', color: 'rgba(255,255,255,.95)', textBorderWidth: 0, position: 'inside' } },
        ],
      },
    },
    {
      name: '31日降雨', type: 'line', xAxisIndex: 1, yAxisIndex: 1, symbol: 'none', smooth: true, data: rain,
      lineStyle: { width: 1, color: '#334155' }, areaStyle: { color: '#7d9fdc', opacity: 1 },
      markLine: markLines([selNoLabel]),
      markPoint: { ...markPointBase, label: lineLabel, data: [pt(d, rainMaxI, rain[rainMaxI], `降雨 ${Math.round(rain[rainMaxI])} mm`, 'top')] },
    },
    ...[5, 4, 3, 2, 1, 0].map(k => ({
      name: HUMIDITY_LABELS[HUMIDITY_KEYS[k]], type: 'line', xAxisIndex: 2, yAxisIndex: 2, stack: 'hum', symbol: 'none', smooth: 0.3,
      data: a.dailyHumidity[k].map(r1), lineStyle: { width: 0 }, areaStyle: { color: HUMIDITY_COLORS[HUMIDITY_KEYS[k]], opacity: 1 }, silent: true,
      ...(k === 5 ? { markLine: markLines([selNoLabel]) } : {}),
    })),
    {
      name: '闷热及以上', type: 'line', xAxisIndex: 2, yAxisIndex: 2, symbol: 'none', smooth: 0.3, data: a.dailyMuggy.map(r1),
      lineStyle: { width: 1, color: '#1f2937' },
      markPoint: { ...markPointBase, label: lineLabel, data: [pt(d, muggyMaxI, a.dailyMuggy[muggyMaxI], `闷热 ${Math.round(a.dailyMuggy[muggyMaxI])}%`, a.dailyMuggy[muggyMaxI] > 62 ? 'bottom' : 'top')] },
    },
    {
      name: '_band', type: 'line', xAxisIndex: 3, yAxisIndex: 3, data: d.map(() => null), symbol: 'none', silent: true, lineStyle: { opacity: 0 },
      markArea: {
        silent: true,
        data: segs.map((seg, i) => [
          {
            xAxis: d[seg.s],
            itemStyle: { color: seg.band.color },
            label: { show: seg.e - seg.s >= (compact ? 24 : 16), position: 'inside', formatter: seg.band.label, color: '#fff', fontSize: compact ? 10.5 : 12, fontFamily: FONT },
          },
          { xAxis: d[Math.min(segs[i + 1]?.s ?? 364, 364)] },
        ]),
      },
      markLine: markLines([selNoLabel]),
    },
    {
      name: '旅游指数', type: 'line', xAxisIndex: 4, yAxisIndex: 4, symbol: 'none', smooth: true, data: a.dailyTourism.map(r1),
      lineStyle: { width: 1, color: '#57534e' }, areaStyle: { color: '#d8d4c2', opacity: 1 },
      markLine: markLines([sel]),
      markPoint: { ...markPointBase, label: lineLabel, data: [pt(d, tourMaxI, a.dailyTourism[tourMaxI], `旅游指数 ${a.dailyTourism[tourMaxI].toFixed(1)}`, 'top')] },
    },
    {
      name: '_best', type: 'line', xAxisIndex: 4, yAxisIndex: 4, symbol: 'none', smooth: true, silent: true,
      data: a.dailyTourism.map(v => (v >= a.tourismThreshold ? r1(v) : null)), lineStyle: { width: 0 }, areaStyle: { color: '#bdb79c', opacity: 1 },
    },
  ];

  return {
    animation: false,
    textStyle: { fontFamily: FONT },
    grid,
    xAxis,
    yAxis,
    axisPointer: { link: [{ xAxisIndex: 'all' }] },
    tooltip: tooltip(params => {
      const i = params[0]?.dataIndex ?? 0;
      return head(params)
        + row(dot('#7ea9e9'), '较晴朗', `${Math.round(a.dailyClearer[i])}%`)
        + row(dot('#7d9fdc'), '31日降雨', `${Math.round(rain[i])} mm`)
        + row(dot('#ff6fb3'), '闷热及以上', `${Math.round(a.dailyMuggy[i])}%`)
        + row(dot(tempBand(temps[i]).color), `均温 · ${tempBand(temps[i]).label}`, `${temps[i].toFixed(1)}°C`)
        + row(dot('#bdb79c'), '旅游指数', a.dailyTourism[i].toFixed(1));
    }),
    series,
  };
}

/* ---------------------------------------------------------------- 气温 */

export function temperatureOption(ctx: ChartCtx) {
  const { a, compact } = ctx;
  const d = a.dates;
  const hi = a.daily.map(x => x.temp_max);
  const lo = a.daily.map(x => x.temp_min);
  const app = a.daily.map(x => x.apparent_temp);
  const step = 5;
  const [yMinRaw, yMaxRaw] = niceRange([...hi, ...lo, ...app], step, 2);
  const yMin = yMinRaw;
  const yMax = yMaxRaw + step;
  const f = frame(ctx, {
    bands: [
      { run: a.hotRun, label: '热季', bg: '#fbe2d7', fg: '#a3412a', tint: 'rgba(244,160,130,.10)' },
      { run: a.coldRun, label: '冷季', bg: '#dde7f9', fg: '#2c55a3', tint: 'rgba(110,150,230,.10)' },
    ],
    yMin, yMax, yStep: step, yFmt: v => `${v}°C`,
  });
  const hiMax = argMax(hi);
  const hiMin = argMin(hi);
  const loMax = argMax(lo);
  const loMin = argMin(lo);
  const hiPts = [pt(d, hiMax, hi[hiMax], `${dayLabel(hiMax)}\n${hi[hiMax].toFixed(0)}°C`), pt(d, hiMin, hi[hiMin], `${dayLabel(hiMin)}\n${hi[hiMin].toFixed(0)}°C`)];
  const loPts = [pt(d, loMax, lo[loMax], `${lo[loMax].toFixed(0)}°C`, 'bottom'), pt(d, loMin, lo[loMin], `${lo[loMin].toFixed(0)}°C`, 'bottom')];
  if (!compact) {
    [a.hotRun, a.coldRun].forEach(run => {
      if (!run || run.all) return;
      [run.start, run.end].forEach(i => {
        if (Math.abs(i - hiMax) > 20 && Math.abs(i - hiMin) > 20) hiPts.push(pt(d, i, hi[i], `${dayLabel(i)}\n${hi[i].toFixed(0)}°C`, 'top'));
      });
    });
  }
  const lines: any[] = [];
  if (yMin < 0 && yMax > 0) lines.push({ yAxis: 0, lineStyle: { color: '#94a3b8', type: 'dashed', width: 1 }, label: { show: false } });
  const rangeData = d.map((_date, i) => [i, lo[i], hi[i]]);
  return {
    animation: false,
    textStyle: { fontFamily: FONT },
    grid: f.grid,
    xAxis: f.xAxis,
    yAxis: f.yAxis,
    tooltip: tooltip(params => {
      const i = params[0]?.dataIndex ?? 0;
      return head(params)
        + row(dot('#c8463b'), '平均高温', `${hi[i].toFixed(1)}°C`)
        + row(dot('#3b6fd1'), '平均低温', `${lo[i].toFixed(1)}°C`)
        + row(dot('#7c5cbf'), '体感温度', `${app[i].toFixed(1)}°C`);
    }),
    series: [
      f.headerSeries,
      f.tintSeries,
      {
        name: '_band',
        type: 'custom',
        silent: true,
        z: 2,
        data: [0],
        renderItem: (_params: any, api: any) => {
          const upper = rangeData.map(([i, _l, h]) => api.coord([i, h]));
          const lower = [...rangeData].reverse().map(([i, l]) => api.coord([i, l]));
          return {
            type: 'polygon',
            shape: { points: [...upper, ...lower] },
            style: {
              fill: {
                type: 'linear',
                x: 0,
                y: 0,
                x2: 0,
                y2: 1,
                colorStops: [
                  { offset: 0, color: 'rgba(200,70,59,.15)' },
                  { offset: 1, color: 'rgba(59,111,209,.14)' },
                ],
              },
            },
          };
        },
      },
      { name: '体感温度', type: 'line', data: app, symbol: 'none', smooth: true, z: 3, lineStyle: { width: 1.2, color: '#7c5cbf', type: 'dotted' }, markLine: lines.length ? markLines(lines) : undefined },
      { name: '平均高温', type: 'line', data: hi, symbol: 'none', smooth: true, z: 4, lineStyle: { width: 2.2, color: '#c8463b' }, markPoint: { ...markPointBase, data: hiPts } },
      { name: '平均低温', type: 'line', data: lo, symbol: 'none', smooth: true, z: 4, lineStyle: { width: 2.2, color: '#3b6fd1' }, markPoint: { ...markPointBase, data: loPts } },
    ],
  };
}

/* ---------------------------------------------------------------- 小时温度 */

export function hourlyOption(ctx: ChartCtx, hourly: Record<string, Record<string, HourData>>) {
  const { a, compact } = ctx;
  const d = a.dates;
  const hours = Array.from({ length: 24 }, (_v, h) => `${h}时`);
  const data: [number, number, number][] = [];
  for (let h = 0; h < 24; h += 1) {
    const monthly = a.months.map((m, i) => Number(hourly[String(i + 1)]?.[String(h)]?.temp ?? m.temp_avg));
    const series = monthlyToDaily(monthly);
    series.forEach((v, day) => data.push([day, h, r1(v)]));
  }
  const left = compact ? 40 : 52;
  const right = compact ? 10 : 52;
  const yCat = (position: 'left' | 'right') => ({
    type: 'category',
    data: hours,
    position,
    axisTick: { show: false },
    axisLine: { show: false },
    axisLabel: { color: AXIS_TEXT, fontSize: 11, fontFamily: FONT, interval: (i: number) => i % (compact ? 4 : 3) === 0 },
    splitLine: { show: false },
  });
  const pieces = TEMP_BANDS.map((b, i) => (i === 0 ? { lt: b.max, color: b.color } : { gte: TEMP_BANDS[i - 1].max, lt: b.max === Infinity ? 999 : b.max, color: b.color }));
  return {
    animation: false,
    textStyle: { fontFamily: FONT },
    grid: { left, right, top: 10, bottom: compact ? 50 : 54 },
    xAxis: { ...xDaily(d, compact), boundaryGap: true, splitLine: { show: false } },
    yAxis: compact ? [yCat('left')] : [yCat('left'), yCat('right')],
    visualMap: { show: false, type: 'piecewise', pieces, dimension: 2, seriesIndex: 0 },
    tooltip: {
      trigger: 'item',
      confine: true,
      backgroundColor: 'rgba(255,255,255,.97)',
      borderColor: '#dbe2ea',
      textStyle: { color: '#0f172a', fontSize: 12, fontFamily: FONT },
      extraCssText: 'box-shadow:0 8px 24px rgba(15,23,42,.12);border-radius:10px;',
      formatter: (p: any) => {
        const [day, h, v] = p.data;
        const band = tempBand(v);
        return `<b>${dayLabel(day)} ${h}:00</b><br/>${dot(band.color)}${band.label} · ${v}°C`;
      },
    },
    series: [
      {
        name: '小时温度',
        type: 'heatmap',
        data,
        progressive: 0,
        emphasis: { disabled: true },
        markLine: markLines([
          ...MONTH_START.slice(1).map(s => ({ xAxis: d[s], lineStyle: { color: 'rgba(255,255,255,.35)', width: 1, type: 'solid' }, label: { show: false } })),
          selectedLine(ctx, d),
        ]),
      },
    ],
  };
}

/* ---------------------------------------------------------------- 云量 */

function bandLabelPoints(dates: string[], layers: number[][], labels: string[], colors: string[], minThickness: number) {
  const pts: any[] = [];
  layers.forEach((layer, k) => {
    const i = argMax(layer);
    if (layer[i] < minThickness) return;
    const below = layers.slice(0, k).reduce((s, l) => s + l[i], 0);
    const idx = Math.min(Math.max(i, 24), 340);
    const y = below + layers[k][idx] / 2;
    pts.push({ coord: [dates[idx], y], symbol: 'none', label: { formatter: labels[k], color: colors[k], textBorderWidth: 0, position: 'inside', fontSize: 11 } });
  });
  return pts;
}

export function cloudOption(ctx: ChartCtx) {
  const { a, compact } = ctx;
  const d = a.dates;
  const f = frame(ctx, {
    bands: [
      { run: a.clearerRun, label: '较晴朗', bg: '#dce7fa', fg: '#2c55a3', tint: 'rgba(0,0,0,0)' },
      { run: a.cloudierRun, label: '较多云', bg: '#e4e8ef', fg: '#334155', tint: 'rgba(0,0,0,0)' },
    ],
    yMin: 0, yMax: 100, yStep: compact ? 20 : 10, yFmt: v => `${v}%`, rightInverse: true,
  });
  const layers = a.dailyCloud
    ? CLOUD_KEYS.map(k => a.dailyCloud![k])
    : CLOUD_KEYS.map((_k, i) => monthlyToDaily(a.months.map(m => m.cloudBands[i])));
  const maxI = argMax(a.dailyClearer);
  const minI = argMin(a.dailyClearer);
  const pts: any[] = [
    pt(d, maxI, a.dailyClearer[maxI], `${dayLabel(maxI)}\n${Math.round(a.dailyClearer[maxI])}%`),
    pt(d, minI, a.dailyClearer[minI], `${dayLabel(minI)}\n${Math.round(a.dailyClearer[minI])}%`, 'bottom'),
  ];
  if (!compact && a.clearerRun && !a.clearerRun.all) {
    [a.clearerRun.start, (a.clearerRun.end + 1) % 365].forEach(i => {
      if (Math.abs(i - maxI) > 25 && Math.abs(i - minI) > 25) pts.push(pt(d, i, a.dailyClearer[i], `${dayLabel(i)}\n${Math.round(a.dailyClearer[i])}%`));
    });
  }
  const labelColors = ['rgba(255,255,255,.95)', '#3b5b8f', '#475569', 'rgba(255,255,255,.95)', 'rgba(255,255,255,.95)'];
  return {
    animation: false,
    textStyle: { fontFamily: FONT },
    grid: f.grid,
    xAxis: f.xAxis,
    yAxis: f.yAxis,
    tooltip: tooltip(params => {
      const i = params[0]?.dataIndex ?? 0;
      return head(params)
        + [...CLOUD_KEYS].reverse().map(k => row(dot(CLOUD_COLORS[k]), CLOUD_LABELS[k], `${Math.round(layers[CLOUD_KEYS.indexOf(k)][i])}%`)).join('')
        + `<div style="border-top:1px solid #e5e7eb;margin-top:4px;padding-top:4px">${row('', '较晴朗合计', `${Math.round(a.dailyClearer[i])}%`)}</div>`;
    }),
    series: [
      f.headerSeries,
      ...CLOUD_KEYS.map((k, i) => ({
        name: CLOUD_LABELS[k], type: 'line', stack: 'cloud', symbol: 'none', smooth: 0.2, silent: true,
        data: layers[i].map(r1), lineStyle: { width: 0 }, areaStyle: { color: CLOUD_COLORS[k], opacity: 1 },
      })),
      {
        name: '较晴朗', type: 'line', symbol: 'none', smooth: 0.2, data: a.dailyClearer.map(r1), lineStyle: { width: 1.2, color: '#1f2937' },
        markPoint: { ...markPointBase, data: [...pts, ...bandLabelPoints(d, layers, CLOUD_KEYS.map(k => CLOUD_LABELS[k]), labelColors, compact ? 18 : 12)] },
        markLine: markLines([selectedLine(ctx, d)]),
        z: 5,
      },
    ],
  };
}

/* ---------------------------------------------------------------- 降水概率 & 降雨量 */

function simpleLineOption(ctx: ChartCtx, cfg: {
  values: number[];
  name: string;
  color: string;
  area: string;
  unit: string;
  digits: number;
  bands: SeasonBand[];
  fixedMax?: number;
  threshold?: Run | null;
  extraRuns?: (Run | null)[];
  floorZero?: boolean;
}) {
  const { a, compact } = ctx;
  const d = a.dates;
  const vMax = Math.max(...cfg.values);
  const vMin = Math.min(...cfg.values);
  const max0 = cfg.fixedMax ?? vMax * 1.15;
  const step = niceStep(max0 - (cfg.floorZero === false ? vMin : 0), compact ? 5 : 6);
  const yMin = cfg.floorZero === false ? Math.floor(vMin / step) * step : 0;
  const yMax = Math.max(step, Math.ceil(max0 / step) * step);
  const fmtV = (v: number) => `${Number(v.toFixed(cfg.digits))}${cfg.unit}`;
  const f = frame(ctx, { bands: cfg.bands, yMin, yMax, yStep: step, yFmt: v => `${Number(v.toFixed(2))}${cfg.unit.trim()}` });
  const maxI = argMax(cfg.values);
  const minI = argMin(cfg.values);
  const pts: any[] = [
    pt(d, maxI, cfg.values[maxI], `${dayLabel(maxI)}\n${fmtV(cfg.values[maxI])}`),
    pt(d, minI, cfg.values[minI], `${dayLabel(minI)}\n${fmtV(cfg.values[minI])}`, cfg.values[minI] - yMin < (yMax - yMin) * 0.12 ? 'top' : 'bottom'),
  ];
  if (!compact) {
    (cfg.extraRuns || []).forEach(run => {
      if (!run || run.all) return;
      [run.start, (run.end + 1) % 365].forEach(i => {
        if (Math.abs(i - maxI) > 25 && Math.abs(i - minI) > 25) pts.push(pt(d, i, cfg.values[i], `${dayLabel(i)}\n${fmtV(cfg.values[i])}`));
      });
    });
  }
  return {
    animation: false,
    textStyle: { fontFamily: FONT },
    grid: f.grid,
    xAxis: f.xAxis,
    yAxis: f.yAxis,
    tooltip: tooltip(params => {
      const vis = visibleParams(params);
      const i = vis[0]?.dataIndex ?? 0;
      return head(params) + row(dot(cfg.color), cfg.name, fmtV(cfg.values[i]));
    }),
    series: [
      f.headerSeries,
      f.tintSeries,
      {
        name: cfg.name, type: 'line', symbol: 'none', smooth: true, data: cfg.values,
        lineStyle: { width: 2.2, color: cfg.color }, areaStyle: { color: cfg.area, opacity: 1 },
        markPoint: { ...markPointBase, data: pts },
      },
    ],
  };
}

export function wetOption(ctx: ChartCtx) {
  const { a } = ctx;
  const values = a.daily.map(x => x.wet_probability);
  return simpleLineOption(ctx, {
    values, name: '湿润日概率', color: '#3b6fd1', area: 'rgba(59,111,209,.12)', unit: '%', digits: 0,
    bands: [{ run: a.wetRun, label: '较湿季', bg: '#dce7fa', fg: '#2c55a3', tint: 'rgba(59,111,209,.06)' }],
    fixedMax: Math.min(100, Math.max(...values) * 1.2),
    extraRuns: [a.wetRun],
  });
}

export function rainOption(ctx: ChartCtx) {
  const { a } = ctx;
  return simpleLineOption(ctx, {
    values: a.daily.map(x => x.precip_31d), name: '31日滑动降雨量', color: '#2f63c4', area: 'rgba(47,99,196,.14)', unit: ' mm', digits: 0,
    bands: [{ run: a.rainyRun, label: '雨季', bg: '#dce7fa', fg: '#2c55a3', tint: 'rgba(59,111,209,.06)' }],
    extraRuns: [a.rainyRun],
  });
}

/* ---------------------------------------------------------------- 湿度 */

export function humidityOption(ctx: ChartCtx) {
  const { a, compact } = ctx;
  const d = a.dates;
  const f = frame(ctx, {
    bands: [{ run: a.muggyRun, label: '较闷热', bg: '#fde3d3', fg: '#a3412a', tint: 'rgba(0,0,0,0)' }],
    yMin: 0, yMax: 100, yStep: compact ? 20 : 10, yFmt: v => `${v}%`,
  });
  const order = [5, 4, 3, 2, 1, 0];
  const layers = order.map(k => a.dailyHumidity[k]);
  const maxI = argMax(a.dailyMuggy);
  const minI = argMin(a.dailyMuggy);
  const pts: any[] = [
    pt(d, maxI, a.dailyMuggy[maxI], `${dayLabel(maxI)}\n${Math.round(a.dailyMuggy[maxI])}%`, a.dailyMuggy[maxI] > 85 ? 'bottom' : 'top'),
    pt(d, minI, a.dailyMuggy[minI], `${dayLabel(minI)}\n${Math.round(a.dailyMuggy[minI])}%`, 'top'),
  ];
  const labelColors = order.map(k => (k >= 4 ? 'rgba(255,255,255,.95)' : '#57534e'));
  return {
    animation: false,
    textStyle: { fontFamily: FONT },
    grid: f.grid,
    xAxis: f.xAxis,
    yAxis: f.yAxis,
    tooltip: tooltip(params => {
      const i = params[0]?.dataIndex ?? 0;
      return head(params)
        + [...HUMIDITY_KEYS].reverse().map(k => row(dot(HUMIDITY_COLORS[k]), HUMIDITY_LABELS[k], `${Math.round(a.dailyHumidity[HUMIDITY_KEYS.indexOf(k)][i])}%`)).join('')
        + `<div style="border-top:1px solid #e5e7eb;margin-top:4px;padding-top:4px">${row('', '闷热及以上', `${Math.round(a.dailyMuggy[i])}%`)}</div>`;
    }),
    series: [
      f.headerSeries,
      ...order.map(k => ({
        name: HUMIDITY_LABELS[HUMIDITY_KEYS[k]], type: 'line', stack: 'hum', symbol: 'none', smooth: 0.3, silent: true,
        data: a.dailyHumidity[k].map(r1), lineStyle: { width: 0 }, areaStyle: { color: HUMIDITY_COLORS[HUMIDITY_KEYS[k]], opacity: 1 },
      })),
      {
        name: '闷热及以上', type: 'line', symbol: 'none', smooth: 0.3, data: a.dailyMuggy.map(r1), lineStyle: { width: 1.2, color: '#1f2937' },
        markPoint: { ...markPointBase, data: [...pts, ...bandLabelPoints(d, layers, order.map(k => HUMIDITY_LABELS[HUMIDITY_KEYS[k]]), labelColors, compact ? 16 : 10)] },
        markLine: markLines([selectedLine(ctx, d)]),
        z: 5,
      },
    ],
  };
}

/* ---------------------------------------------------------------- 风 */

export function windOption(ctx: ChartCtx) {
  const { a } = ctx;
  return simpleLineOption(ctx, {
    values: a.daily.map(x => x.wind), name: '平均风速', color: '#374151', area: 'rgba(55,65,81,.10)', unit: ' m/s', digits: 1,
    bands: [{ run: a.windyRun, label: '多风期', bg: '#e4e8ef', fg: '#334155', tint: 'rgba(100,116,139,.06)' }],
    extraRuns: [a.windyRun],
  });
}

/* ---------------------------------------------------------------- 太阳能 */

export function solarOption(ctx: ChartCtx) {
  const { a } = ctx;
  return simpleLineOption(ctx, {
    values: a.daily.map(x => x.solar_kwh), name: '短波太阳能', color: '#c27c0e', area: 'rgba(246,190,80,.45)', unit: ' kWh', digits: 1,
    bands: [{ run: a.brightRun, label: '较明亮期', bg: '#fcefd2', fg: '#8a5a07', tint: 'rgba(246,190,80,.08)' }],
    extraRuns: [a.brightRun],
  });
}

/* ---------------------------------------------------------------- 旅游 */

export function tourismOption(ctx: ChartCtx) {
  const { a, compact } = ctx;
  const d = a.dates;
  const runs: Run[] = [];
  let start = -1;
  a.dailyTourism.forEach((v, i) => {
    if (v >= a.tourismThreshold && start < 0) start = i;
    if ((v < a.tourismThreshold || i === 364) && start >= 0) {
      const end = v < a.tourismThreshold ? i - 1 : i;
      runs.push({ start, end, length: end - start + 1 });
      start = -1;
    }
  });
  const f = frame(ctx, {
    bands: runs.map(run => ({ run, label: '最佳', bg: '#ebe7d6', fg: '#57534e', tint: 'rgba(0,0,0,0)' })),
    yMin: 0, yMax: 10, yStep: compact ? 2 : 1, yFmt: v => `${v}`,
  });
  const maxI = argMax(a.dailyTourism);
  return {
    animation: false,
    textStyle: { fontFamily: FONT },
    grid: f.grid,
    xAxis: f.xAxis,
    yAxis: f.yAxis,
    tooltip: tooltip(params => {
      const i = params[0]?.dataIndex ?? 0;
      return head(params)
        + row(dot('#bdb79c'), '旅游指数', a.dailyTourism[i].toFixed(1))
        + row(dot('#2a9d8f'), '沙滩/泳池指数', a.dailyBeach[i].toFixed(1));
    }),
    series: [
      f.headerSeries,
      f.tintSeries,
      {
        name: '旅游指数', type: 'line', symbol: 'none', smooth: true, data: a.dailyTourism.map(r1),
        lineStyle: { width: 1.4, color: '#57534e' }, areaStyle: { color: '#dcd8c6', opacity: 1 },
        markPoint: { ...markPointBase, data: [pt(d, maxI, a.dailyTourism[maxI], `${dayLabel(maxI)}\n${a.dailyTourism[maxI].toFixed(1)}`)] },
      },
      {
        name: '_best', type: 'line', symbol: 'none', smooth: true, silent: true,
        data: a.dailyTourism.map(v => (v >= a.tourismThreshold ? r1(v) : null)), lineStyle: { width: 0 }, areaStyle: { color: '#bfb99e', opacity: 1 },
      },
      { name: '沙滩/泳池指数', type: 'line', symbol: 'none', smooth: true, data: a.dailyBeach.map(r1), lineStyle: { width: 1.8, color: '#2a9d8f', type: 'dashed' } },
    ],
  };
}
