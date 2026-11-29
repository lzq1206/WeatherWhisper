import React, { useMemo } from 'react';
import type { Analysis } from './analysis';
import {
  cloudOption,
  hourlyOption,
  humidityOption,
  rainOption,
  solarOption,
  summaryOption,
  temperatureOption,
  tourismOption,
  wetOption,
  windOption,
} from './chartOptions';
import {
  CLOUD_COLORS,
  CLOUD_KEYS,
  CLOUD_LABELS,
  HUMIDITY_COLORS,
  HUMIDITY_KEYS,
  HUMIDITY_LABELS,
  HUMIDITY_THRESHOLDS,
  MONTHS,
  TEMP_BANDS,
  fmt,
  runMonths,
  runText,
  tempBand,
  type StationData,
} from './climate';
import { Card, ChartCard, MonthTable, Prose, SeasonCard, SectionTitle } from './ui';

interface SparkSectionsProps {
  data: StationData;
  a: Analysis;
  selectedMonth: number;
  onMonthChange: (m: number) => void;
  compact: boolean;
  chartsOnly: boolean;
}

/** 根据温度在全年的范围渲染 WeatherSpark 风格的水平渐变温标条。 */
const TempRangeBar: React.FC<{ minLow: number; maxHigh: number; coldLow: number; hotHigh: number }> = ({
  minLow,
  maxHigh,
  coldLow,
  hotHigh,
}) => {
  const spanMin = Math.min(-25, Math.floor(minLow - 6));
  const spanMax = Math.max(42, Math.ceil(maxHigh + 6));
  const pct = (v: number) => Math.max(2, Math.min(98, ((v - spanMin) / (spanMax - spanMin)) * 100));
  const left = pct(coldLow);
  const right = pct(hotHigh);
  return (
    <div className="my-5 select-none">
      <div className="relative h-5 text-[12px] font-bold tabular-nums">
        <span className="absolute -translate-x-1/2 text-[#2c55a3]" style={{ left: `${left}%` }}>
          {Math.round(coldLow)}°C
        </span>
        <span className="absolute -translate-x-1/2 text-[#b83f2f]" style={{ left: `${right}%` }}>
          {Math.round(hotHigh)}°C
        </span>
      </div>
      <div className="relative h-2.5 rounded-full bg-[#eef2f6]">
        <div
          className="absolute top-0 h-full rounded-full"
          style={{
            left: `${left}%`,
            width: `${Math.max(4, right - left)}%`,
            background: 'linear-gradient(90deg, #6ba4d9 0%, #63a074 42%, #e6c66d 72%, #c45646 100%)',
          }}
        />
      </div>
      <div className="mt-1.5 flex justify-between text-[11.5px] text-[#64748b] tabular-nums">
        <span>常年日低温谷值 {fmt(minLow, 1, '°C')}</span>
        <span>常年日高温峰值 {fmt(maxHigh, 1, '°C')}</span>
      </div>
    </div>
  );
};

/** 温度色带图例（小时温度热图下方，仿 WeatherSpark 彩色标签条）。 */
const TempBandStrip: React.FC = () => (
  <div className="mt-3 px-3 sm:px-6">
    <div className="flex flex-wrap items-center justify-center gap-1">
      {TEMP_BANDS.map((band, i) => (
        <div key={band.key} className="flex flex-col items-center">
          <span
            className="rounded px-2 py-0.5 text-[11px] font-semibold text-white"
            style={{ background: band.color }}
          >
            {band.label}
          </span>
          <span className="mt-0.5 text-[10px] text-[#64748b] tabular-nums">
            {i === 0 ? `<${band.max}°` : band.max === Infinity ? `≥${TEMP_BANDS[i - 1].max}°` : `${TEMP_BANDS[i - 1].max}–${band.max}°`}
          </span>
        </div>
      ))}
    </div>
  </div>
);

/** 湿度露点阈值色带图例。 */
const HumidityBandStrip: React.FC = () => (
  <div className="mt-3 px-3 sm:px-6">
    <div className="flex flex-wrap items-center justify-center gap-1">
      {HUMIDITY_KEYS.map((k, i) => (
        <div key={k} className="flex flex-col items-center">
          <span
            className="rounded px-2 py-0.5 text-[11px] font-semibold"
            style={{ background: HUMIDITY_COLORS[k], color: i >= 4 ? '#fff' : '#334155' }}
          >
            {HUMIDITY_LABELS[k]}
          </span>
          <span className="mt-0.5 text-[10px] text-[#64748b] tabular-nums">
            {i === 0
              ? `<${HUMIDITY_THRESHOLDS[0]}°`
              : i === HUMIDITY_KEYS.length - 1
                ? `≥${HUMIDITY_THRESHOLDS[i - 1]}°`
                : `${HUMIDITY_THRESHOLDS[i - 1]}–${HUMIDITY_THRESHOLDS[i]}°`}
          </span>
        </div>
      ))}
    </div>
  </div>
);

const SparkSections: React.FC<SparkSectionsProps> = ({
  data,
  a,
  selectedMonth,
  onMonthChange,
  compact,
  chartsOnly,
}) => {
  const city = data.metadata.city_short_zh || data.metadata.city;
  const ctx = useMemo(() => ({ a, compact, selectedMonth }), [a, compact, selectedMonth]);

  const optSummary = useMemo(() => summaryOption(ctx), [ctx]);
  const optTemp = useMemo(() => temperatureOption(ctx), [ctx]);
  const optHourly = useMemo(() => (data.hourly_monthly ? hourlyOption(ctx, data.hourly_monthly) : null), [ctx, data.hourly_monthly]);
  const optCloud = useMemo(() => cloudOption(ctx), [ctx]);
  const optWet = useMemo(() => wetOption(ctx), [ctx]);
  const optRain = useMemo(() => rainOption(ctx), [ctx]);
  const optHumidity = useMemo(() => humidityOption(ctx), [ctx]);
  const optWind = useMemo(() => windOption(ctx), [ctx]);
  const optTourism = useMemo(() => tourismOption(ctx), [ctx]);
  const optSolar = useMemo(() => solarOption(ctx), [ctx]);

  const hotM = a.months[a.hottestMonth];
  const coldM = a.months[a.coldestMonth];
  const wetM = a.months[a.wettestMonth];
  const dryM = a.months[a.driestMonth];
  const clearM = a.months[a.clearestMonth];
  const cloudM = a.months[a.cloudiestMonth];
  const muggyM = a.months[a.muggiestMonth];
  const windM = a.months[a.windiestMonth];
  const calmM = a.months[a.calmestMonth];
  const tourM = a.months[a.bestTourismMonth];
  const brightM = a.months[a.brightestMonth];
  const darkM = a.months[a.darkestMonth];
  const bestVisit = data.yearly.best_tourism_months || data.yearly.best_time || MONTHS[a.bestTourismMonth];

  const kpiCards = [
    {
      label: '最热月份',
      value: MONTHS[a.hottestMonth],
      sub: (
        <>
          平均高温 <b className="text-[#b83f2f]">{fmt(hotM.temp_max, 1, '°C')}</b>
        </>
      ),
    },
    {
      label: '最冷月份',
      value: MONTHS[a.coldestMonth],
      sub: (
        <>
          平均低温 <b className="text-[#2c55a3]">{fmt(coldM.temp_min, 1, '°C')}</b>
        </>
      ),
    },
    {
      label: '最多雨月份',
      value: MONTHS[a.wettestMonth],
      sub: `月均 ${Math.round(wetM.precip)} mm；最少 ${MONTHS[a.driestMonth]}`,
    },
    {
      label: '最晴朗月份',
      value: MONTHS[a.clearestMonth],
      sub: `较晴朗 ${Math.round(clearM.clearer)}%；最多云 ${MONTHS[a.cloudiestMonth]}`,
    },
    {
      label: '最闷热月份',
      value: MONTHS[a.muggiestMonth],
      sub: `闷热及以上占 ${Math.round(muggyM.muggy)}%`,
    },
    {
      label: '最佳旅游月',
      value: MONTHS[a.bestTourismMonth],
      sub: `旅游指数 ${fmt(tourM.tourism, 1)} / 10`,
    },
  ];

  const tempCellStyle = (v: number): React.CSSProperties => ({ backgroundColor: tempBand(v).tint });
  const blueCellStyle = (v: number, max: number): React.CSSProperties => {
    const ratio = max > 0 ? Math.min(1, v / max) : 0;
    return { backgroundColor: `rgba(59, 111, 209, ${(0.06 + ratio * 0.24).toFixed(2)})` };
  };
  const amberCellStyle = (v: number, max: number): React.CSSProperties => {
    const ratio = max > 0 ? Math.min(1, v / max) : 0;
    return { backgroundColor: `rgba(234, 179, 8, ${(0.08 + ratio * 0.28).toFixed(2)})` };
  };

  const maxPrecip = Math.max(...a.months.map(m => m.precip), 1);
  const maxSolar = Math.max(...a.months.map(m => m.solarDaily), 1);

  return (
    <div className="min-w-0">
      {/* 1. 总览：左摘要卡 + 右 2x3 极值小卡 */}
      <section id="sec-summary" className="spark-anchor">
        {!chartsOnly ? (
          <div className="grid gap-4 lg:grid-cols-[1.55fr_1fr]">
            <Card className="px-4 py-5 sm:px-6 sm:py-6">
              <p className="text-[18px] font-bold leading-[1.55] text-[#0f1a2e] sm:text-[20px]">
                {data.yearly.overview || `${city}年平均气温 ${fmt(data.yearly.avg_temp, 1, '°C')}，年降水量约 ${Math.round(data.yearly.total_precip)} mm。`}
              </p>

              <TempRangeBar
                minLow={a.minLow}
                maxHigh={a.maxHigh}
                coldLow={coldM.temp_min}
                hotHigh={hotM.temp_max}
              />

              <p className="text-[14.5px] leading-[1.7] text-[#334155]">
                全年之中，气温通常在 <b>{fmt(coldM.temp_min, 1, '°C')}</b> 至 <b>{fmt(hotM.temp_max, 1, '°C')}</b> 之间变化，年平均气温 <b>{fmt(data.yearly.avg_temp, 1, '°C')}</b>，平均体感 <b>{fmt(data.yearly.avg_apparent_temp ?? data.yearly.avg_temp, 1, '°C')}</b>。
              </p>

              <p className="mt-3 text-[14.5px] leading-[1.7] text-[#334155]">
                根据{' '}
                <a href="#sec-tourism" className="font-semibold text-[#2563eb] hover:underline">
                  旅游指数
                </a>
                ，前往{city}开展户外活动较适宜的时段为 <b>{bestVisit}</b>（峰值月份 <b>{MONTHS[a.bestTourismMonth]}</b>，均分 <b>{fmt(data.yearly.tourism_score_avg ?? tourM.tourism, 1)}</b>）。
              </p>
            </Card>

            <div className="grid grid-cols-2 gap-3">
              {kpiCards.map(item => (
                <div
                  key={item.label}
                  className="rounded-2xl border border-[#e3e8ef] bg-white px-4 py-3.5"
                >
                  <div className="text-[12px] font-semibold text-[#64748b]">{item.label}</div>
                  <div className="mt-1 text-[21px] font-extrabold tracking-tight text-[#0f1a2e] sm:text-[23px]">
                    {item.value}
                  </div>
                  <div className="mt-1 text-[12px] leading-[1.45] text-[#475569] tabular-nums">{item.sub}</div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <div className="mt-4">
          <ChartCard
            title={`${city}逐月气候总览`}
            option={optSummary}
            height={compact ? 298 : 332}
            caption={
              <>
                {city}全年气候概览：由上至下依次为天空云量分布、31日滑动降雨量、露点湿度舒适度、逐日均温感受色带与旅游指数。最热月份为{' '}
                <b>{MONTHS[a.hottestMonth]}</b>（平均高温 <b>{fmt(hotM.temp_max, 1, '°C')}</b>），最冷月份为{' '}
                <b>{MONTHS[a.coldestMonth]}</b>（平均低温 <b>{fmt(coldM.temp_min, 1, '°C')}</b>）；最晴朗月份在{' '}
                <b>{MONTHS[a.clearestMonth]}</b>，降水峰值在 <b>{MONTHS[a.wettestMonth]}</b>（月均 <b>{Math.round(wetM.precip)} mm</b>）。
              </>
            }
          />
        </div>
      </section>

      {/* 2. 气温 */}
      <SectionTitle id="sec-temperature">{city}逐月气温</SectionTitle>
      {!chartsOnly ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <SeasonCard
            title="热季"
            run={a.hotRun}
            color="#d97745"
            titleColor="#a3412a"
            note={<>日平均高温高于 <b>{a.hotThreshold}°C</b></>}
          />
          <SeasonCard
            title="冷季"
            run={a.coldRun}
            color="#6f9ae8"
            titleColor="#2c55a3"
            note={<>日平均高温低于 <b>{a.coldThreshold}°C</b></>}
          />
        </div>
      ) : null}

      <Prose hidden={chartsOnly}>
        {a.hotRun && !a.hotRun.all ? (
          <p>
            <b>热季</b>持续 <b>{runMonths(a.hotRun)} 个月</b>，从 <b>{runText(a.hotRun)}</b>，期间日平均高温超过 <b>{a.hotThreshold}°C</b>。{city}一年中最热的月份是 <b>{MONTHS[a.hottestMonth]}</b>，平均高温 <b>{fmt(hotM.temp_max, 1, '°C')}</b>，平均低温 <b>{fmt(hotM.temp_min, 1, '°C')}</b>。
          </p>
        ) : null}
        {a.coldRun && !a.coldRun.all ? (
          <p>
            <b>冷季</b>持续 <b>{runMonths(a.coldRun)} 个月</b>，从 <b>{runText(a.coldRun)}</b>，期间日平均高温低于 <b>{a.coldThreshold}°C</b>。一年中最冷的月份是 <b>{MONTHS[a.coldestMonth]}</b>，平均低温 <b>{fmt(coldM.temp_min, 1, '°C')}</b>，平均高温 <b>{fmt(coldM.temp_max, 1, '°C')}</b>。
          </p>
        ) : null}
      </Prose>

      <div className="space-y-4">
        <ChartCard
          title={`${city}平均高温与低温`}
          option={optTemp}
          height={compact ? 310 : 370}
          legend={[
            { label: '平均高温', color: '#c8463b', kind: 'line' },
            { label: '平均低温', color: '#3b6fd1', kind: 'line' },
            { label: '体感温度', color: '#7c5cbf', kind: 'dot' },
          ]}
          caption="日平均高温（红线）与日平均低温（蓝线），阴影区间为日较差范围；紫色点线为平均体感温度。"
        />

        <MonthTable
          title={`${city}逐月平均气温`}
          head="均值"
          selectedMonth={selectedMonth}
          onMonthClick={onMonthChange}
          rows={[
            {
              label: '高温',
              marker: '#c8463b',
              values: a.months.map(m => `${Math.round(m.temp_max)}°C`),
              cellStyle: i => tempCellStyle(a.months[i].temp_max),
              emphasize: [a.hottestMonth],
            },
            {
              label: '均温',
              marker: '#e2a336',
              values: a.months.map(m => `${Math.round(m.temp_avg)}°C`),
              cellStyle: i => tempCellStyle(a.months[i].temp_avg),
            },
            {
              label: '低温',
              marker: '#3b6fd1',
              values: a.months.map(m => `${Math.round(m.temp_min)}°C`),
              cellStyle: i => tempCellStyle(a.months[i].temp_min),
              emphasize: [a.coldestMonth],
            },
          ]}
        />

        {optHourly ? (
          <>
            <Prose hidden={chartsOnly}>
              <p>
                下图以紧凑方式呈现全年逐小时平均气温分布：横轴为一年中的日期，纵轴为一天中的小时（0–23 时），颜色表示对应日期与时段的平均气温区间。
              </p>
            </Prose>
            <ChartCard
              title={`${city}平均逐小时气温`}
              option={optHourly}
              height={compact ? 290 : 340}
              below={<TempBandStrip />}
              caption="按固定绝对温度区间着色的逐小时平均气温（基于 OneBuilding TMY 典型气象年逐时参考数据，月间平滑插值）。"
            />
          </>
        ) : null}
      </div>

      {/* 3. 云量 */}
      <SectionTitle id="sec-clouds">云量</SectionTitle>
      {!chartsOnly ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <SeasonCard
            title="较晴朗时期"
            run={a.clearerRun}
            color="#6f9ae8"
            titleColor="#2c55a3"
            note={<>最晴朗月份：<b>{MONTHS[a.clearestMonth]}</b>（{Math.round(clearM.clearer)}%）</>}
          />
          <SeasonCard
            title="较多云时期"
            run={a.cloudierRun}
            color="#8c96a7"
            titleColor="#334155"
            note={<>最多云月份：<b>{MONTHS[a.cloudiestMonth]}</b>（{Math.round(cloudM.cloudier)}%）</>}
          />
        </div>
      ) : null}

      <Prose hidden={chartsOnly}>
        {a.clearerRun && !a.clearerRun.all ? (
          <p>
            {city}一年中<b>较晴朗时期</b>约从 <b>{runText(a.clearerRun)}</b>，持续 <b>{runMonths(a.clearerRun)} 个月</b>。最晴朗的月份是 <b>{MONTHS[a.clearestMonth]}</b>，平均有 <b>{Math.round(clearM.clearer)}%</b> 的时间为晴朗、大部晴朗或局部多云。
          </p>
        ) : null}
        {a.cloudierRun && !a.cloudierRun.all ? (
          <p>
            <b>较多云时期</b>约从 <b>{runText(a.cloudierRun)}</b>，持续 <b>{runMonths(a.cloudierRun)} 个月</b>。云量最多的月份是 <b>{MONTHS[a.cloudiestMonth]}</b>，平均有 <b>{Math.round(cloudM.cloudier)}%</b> 的时间为大部多云或阴天。
          </p>
        ) : null}
      </Prose>

      <div className="space-y-4">
        <ChartCard
          title={`${city}云量分级占比`}
          option={optCloud}
          height={compact ? 300 : 350}
          legend={CLOUD_KEYS.map(k => ({ label: CLOUD_LABELS[k], color: CLOUD_COLORS[k], kind: 'box' as const }))}
          caption="按天空云量覆盖比例划分的 5 个等级时间占比；黑线区分“较晴朗（晴朗/大部晴朗/局部多云）”与“较多云（大部多云/阴天）”。"
        />

        <MonthTable
          title={`${city}逐月晴阴比例`}
          head="比例"
          selectedMonth={selectedMonth}
          onMonthClick={onMonthChange}
          rows={[
            { label: '较多云', marker: '#8c96a7', values: a.months.map(m => `${Math.round(m.cloudier)}%`) },
            { label: '较晴朗', marker: '#7ea9e9', values: a.months.map(m => `${Math.round(m.clearer)}%`) },
          ]}
        />
      </div>

      {/* 4. 降水与降雨 */}
      <SectionTitle id="sec-precipitation">降水</SectionTitle>
      {!chartsOnly ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <SeasonCard
            title="较湿润时期"
            run={a.wetRun}
            color="#4c7dd9"
            titleColor="#2c55a3"
            note={<>降水日最多：<b>{MONTHS[a.mostWetDaysMonth]}</b>（约 {fmt(a.months[a.mostWetDaysMonth].precip_days, 1, ' 天')}）</>}
          />
          <SeasonCard
            title="较干燥时期"
            run={a.dryRun}
            color="#94a3b8"
            titleColor="#475569"
            note={<>降水日最少：<b>{MONTHS[a.fewestWetDaysMonth]}</b>（约 {fmt(a.months[a.fewestWetDaysMonth].precip_days, 1, ' 天')}）</>}
          />
        </div>
      ) : null}

      <Prose hidden={chartsOnly}>
        <p>
          {a.wetRun && !a.wetRun.all ? (
            <>
              {city}的<b>较湿润时期</b>持续 <b>{runMonths(a.wetRun)} 个月</b>（<b>{runText(a.wetRun)}</b>），日均湿润概率超过 <b>{a.wetThreshold}%</b>。
            </>
          ) : null}
          降水日数最多的月份是 <b>{MONTHS[a.mostWetDaysMonth]}</b>（平均 <b>{fmt(a.months[a.mostWetDaysMonth].precip_days, 1, ' 天')}</b>），最少的月份是 <b>{MONTHS[a.fewestWetDaysMonth]}</b>（平均 <b>{fmt(a.months[a.fewestWetDaysMonth].precip_days, 1, ' 天')}</b>）。
        </p>
      </Prose>

      <div className="space-y-4">
        <ChartCard
          title={`${city}每日降水概率`}
          option={optWet}
          height={compact ? 270 : 320}
          legend={[{ label: '湿润日概率', color: '#3b6fd1', kind: 'line' }]}
          caption="一年中每一天出现有效降水的气候常年概率（15 日环形平滑）。"
        />

        <Prose hidden={chartsOnly}>
          <p>
            为呈现月内变化而非仅看月总量，下图以每日为中心计算 <b>31 日滑动累计降水量</b>。{city}全年降水量约 <b>{Math.round(data.yearly.total_precip)} mm</b>，降水最多的月份是 <b>{MONTHS[a.wettestMonth]}</b>（月均 <b>{Math.round(wetM.precip)} mm</b>），最少的月份是 <b>{MONTHS[a.driestMonth]}</b>（月均 <b>{Math.round(dryM.precip)} mm</b>）。
          </p>
        </Prose>

        <ChartCard
          title={`${city}31日滑动平均降水量`}
          option={optRain}
          height={compact ? 270 : 320}
          legend={[{ label: '31日滑动降水量', color: '#2f63c4', kind: 'line' }]}
          caption="以当日为中心的 31 天滑动累计平均降水量（mm）。"
        />

        <MonthTable
          title={`${city}逐月降水量与降水日数`}
          head="指标"
          selectedMonth={selectedMonth}
          onMonthClick={onMonthChange}
          rows={[
            {
              label: '降水量',
              marker: '#2f63c4',
              values: a.months.map(m => `${Math.round(m.precip)} mm`),
              cellStyle: i => blueCellStyle(a.months[i].precip, maxPrecip),
              emphasize: [a.wettestMonth],
            },
            {
              label: '降水日数',
              marker: '#60a5fa',
              values: a.months.map(m => `${fmt(m.precip_days, 1, '天')}`),
            },
            {
              label: '湿润概率',
              marker: '#93c5fd',
              values: a.months.map(m => `${Math.round(m.precip_probability ?? 0)}%`),
            },
          ]}
        />
      </div>

      {/* 5. 湿度 */}
      <SectionTitle id="sec-humidity">湿度</SectionTitle>
      <Prose hidden={chartsOnly}>
        <p>
          湿度舒适度基于<b>露点温度</b>划分：露点越低体感越干爽，露点越高汗液越难蒸发、体感越闷热。{city}年平均相对湿度 <b>{fmt(data.yearly.avg_humidity, 1, '%')}</b>，平均露点 <b>{fmt(data.yearly.avg_dew_point, 1, '°C')}</b>。
          {a.muggyRun && !a.muggyRun.all ? (
            <>
              {' '}<b>较闷热时期</b>持续约 <b>{runMonths(a.muggyRun)} 个月</b>（<b>{runText(a.muggyRun)}</b>），最闷热的月份为 <b>{MONTHS[a.muggiestMonth]}</b>（约 <b>{fmt(muggyM.muggyDays, 1, ' 天')}</b> 处于闷热及以上状态）。
            </>
          ) : (
            <> 全年闷热天气占比最高月份为 <b>{MONTHS[a.muggiestMonth]}</b>（约 <b>{Math.round(muggyM.muggy)}%</b>）。</>
          )}
        </p>
      </Prose>

      <div className="space-y-4">
        <ChartCard
          title={`${city}湿度舒适度分级`}
          option={optHumidity}
          height={compact ? 300 : 350}
          below={<HumidityBandStrip />}
          caption="按露点温度划分的 6 档湿度舒适度时间占比；黑线表示“闷热 / 闷热难受 / 极度难受”三档合计占比。"
        />

        <MonthTable
          title={`${city}逐月闷热天数与相对湿度`}
          head="指标"
          selectedMonth={selectedMonth}
          onMonthClick={onMonthChange}
          rows={[
            { label: '闷热天数', marker: '#ff6fb3', values: a.months.map(m => `${fmt(m.muggyDays, 1, '天')}`) },
            { label: '相对湿度', marker: '#64748b', values: a.months.map(m => `${Math.round(m.humidity)}%`) },
            { label: '平均露点', marker: '#0ea5e9', values: a.months.map(m => `${fmt(m.dew_point_avg, 1, '°C')}`) },
          ]}
        />
      </div>

      {/* 6. 风 */}
      <SectionTitle id="sec-wind">风</SectionTitle>
      <Prose hidden={chartsOnly}>
        <p>
          {city}年平均风速约 <b>{fmt(data.yearly.avg_wind, 2, ' m/s')}</b>。
          {a.windyRun && !a.windyRun.all ? (
            <>
              <b>多风期</b>持续约 <b>{runMonths(a.windyRun)} 个月</b>（<b>{runText(a.windyRun)}</b>），平均风速超过 <b>{a.windThreshold} m/s</b>。
            </>
          ) : null}
          风速最大的月份是 <b>{MONTHS[a.windiestMonth]}</b>（平均 <b>{fmt(windM.wind, 1, ' m/s')}</b>），最平静的月份是 <b>{MONTHS[a.calmestMonth]}</b>（平均 <b>{fmt(calmM.wind, 1, ' m/s')}</b>）。
        </p>
      </Prose>

      <div className="space-y-4">
        <ChartCard
          title={`${city}平均风速`}
          option={optWind}
          height={compact ? 260 : 310}
          legend={[{ label: '平均风速 (m/s)', color: '#374151', kind: 'line' }]}
          caption="广域日均风速变化曲线（m/s）；局部风速受地形与建筑影响可能与平均值存在差异。"
        />

        <MonthTable
          title={`${city}逐月平均风速与主导风向`}
          head="指标"
          selectedMonth={selectedMonth}
          onMonthClick={onMonthChange}
          rows={[
            { label: '平均风速', marker: '#374151', values: a.months.map(m => `${fmt(m.wind, 1)} m/s`) },
            { label: '主导风向', marker: '#64748b', values: a.months.map(m => m.wind_dir_text || '—') },
          ]}
        />
      </div>

      {/* 7. 最佳访问时间 / 旅游指数 */}
      <SectionTitle id="sec-tourism">最佳访问时间</SectionTitle>
      <Prose hidden={chartsOnly}>
        <p>
          综合每日 8:00–21:00 的体感温度、云量与降水概率计算 0–10 分<b>旅游指数</b>（数值越高表示天气越晴朗温和、降水越少）。{city}最适宜户外游览的时段为 <b>{bestVisit}</b>，峰值月份为 <b>{MONTHS[a.bestTourismMonth]}</b>（<b>{fmt(tourM.tourism, 1)} / 10</b>）。虚线同时给出偏向温暖晴朗天气的<b>沙滩/泳池指数</b>。
        </p>
      </Prose>

      <div className="space-y-4">
        <ChartCard
          title={`${city}旅游指数与沙滩/泳池指数`}
          option={optTourism}
          height={compact ? 270 : 320}
          legend={[
            { label: '旅游指数', color: '#8f886b', kind: 'box' },
            { label: '沙滩/泳池指数', color: '#2a9d8f', kind: 'dash' },
          ]}
          caption="旅游指数（0–10 分）基于体感温度（权重 50%）、云量（25%）与降水概率（25%）综合计算；深色填充区为全年排名前 25% 的较佳窗口。"
        />

        <MonthTable
          title={`${city}逐月舒适度评分`}
          head="评分"
          selectedMonth={selectedMonth}
          onMonthClick={onMonthChange}
          rows={[
            {
              label: '旅游指数',
              marker: '#8f886b',
              values: a.months.map(m => fmt(m.tourism, 1)),
              emphasize: [a.bestTourismMonth],
            },
            { label: '沙滩/泳池', marker: '#2a9d8f', values: a.months.map(m => fmt(m.beach, 1)) },
            { label: '体感评价', values: a.months.map(m => m.comfort_label || '—') },
          ]}
        />
      </div>

      {/* 8. 太阳能 */}
      <SectionTitle id="sec-solar">太阳能</SectionTitle>
      {!chartsOnly ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <SeasonCard
            title="较明亮时期"
            run={a.brightRun}
            color="#d9971e"
            titleColor="#8a5a07"
            note={<>最明亮月份：<b>{MONTHS[a.brightestMonth]}</b>（日均 {fmt(brightM.solarDaily, 1, ' kWh/m²')}）</>}
          />
          <SeasonCard
            title="较暗淡时期"
            run={a.darkRun}
            color="#94a3b8"
            titleColor="#475569"
            note={<>最暗淡月份：<b>{MONTHS[a.darkestMonth]}</b>（日均 {fmt(darkM.solarDaily, 1, ' kWh/m²')}）</>}
          />
        </div>
      ) : null}

      <Prose hidden={chartsOnly}>
        <p>
          {city}全年累计短波太阳辐射约 <b>{Math.round(data.yearly.total_solar)} kWh/m²</b>。一年中辐射最强的月份是 <b>{MONTHS[a.brightestMonth]}</b>（日均 <b>{fmt(brightM.solarDaily, 2, ' kWh/m²')}</b>），最弱的月份是 <b>{MONTHS[a.darkestMonth]}</b>（日均 <b>{fmt(darkM.solarDaily, 2, ' kWh/m²')}</b>）。
        </p>
      </Prose>

      <div className="space-y-4">
        <ChartCard
          title={`${city}每日入射短波太阳能`}
          option={optSolar}
          height={compact ? 260 : 310}
          legend={[{ label: '日均短波太阳能 (kWh/m²/日)', color: '#c27c0e', kind: 'line' }]}
          caption="每日到达水平地表的短波太阳辐射能量（kWh/m²/日）。"
        />

        <MonthTable
          title={`${city}逐月日均短波太阳能`}
          head="指标"
          selectedMonth={selectedMonth}
          onMonthClick={onMonthChange}
          rows={[
            {
              label: 'kWh/m²/日',
              marker: '#c27c0e',
              values: a.months.map(m => fmt(m.solarDaily, 1)),
              cellStyle: i => amberCellStyle(a.months[i].solarDaily, maxSolar),
              emphasize: [a.brightestMonth],
            },
          ]}
        />
      </div>

      {/* 9. 数据来源说明 */}
      {!chartsOnly ? (
        <section id="sec-sources" className="spark-anchor mt-12">
          <Card className="px-4 py-5 sm:px-6">
            <h3 className="text-[16px] font-bold text-[#0f1a2e]">数据来源与口径说明</h3>
            <dl className="mt-3 grid gap-x-6 gap-y-2 text-[13px] text-[#475569] sm:grid-cols-2">
              <div>
                <dt className="font-semibold text-[#1f2937]">参考站点</dt>
                <dd>
                  {data.metadata.source_station_city || data.metadata.city}（WMO {data.metadata.wmo}）
                  {data.metadata.lat != null && data.metadata.lon != null
                    ? ` · ${data.metadata.lat.toFixed(2)}°N, ${data.metadata.lon.toFixed(2)}°E`
                    : ''}
                  {data.metadata.elev != null ? ` · 海拔 ${data.metadata.elev.toFixed(0)} m` : ''}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-[#1f2937]">气候常年基准期</dt>
                <dd>{data.yearly.climate_normal_period || '1991–2020'} · {data.yearly.temperature_source || 'NOAA GSOD'}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="font-semibold text-[#1f2937]">格点与逐时参考</dt>
                <dd>{data.yearly.gridded_source || 'NASA POWER / MERRA-2 逐日再分析'}；逐小时温度热图采用 OneBuilding TMY 参考数据。</dd>
              </div>
            </dl>
          </Card>
        </section>
      ) : null}
    </div>
  );
};

export default SparkSections;
