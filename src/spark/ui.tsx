import React, { useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import { Download } from 'lucide-react';
import { MONTHS, MONTH_START, runMonths, runSegments, runText, type Run } from './climate';

/* eslint-disable @typescript-eslint/no-explicit-any */

export function useCompact(breakpoint = 640) {
  const [compact, setCompact] = React.useState(() => (typeof window !== 'undefined' ? window.innerWidth < breakpoint : false));
  useEffect(() => {
    const onResize = () => setCompact(window.innerWidth < breakpoint);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [breakpoint]);
  return compact;
}

/** ECharts 包装：自动 resize，并把实例回传给父组件（用于下载 PNG）。 */
export const EChart: React.FC<{ option: any; height: number; chartRef?: React.MutableRefObject<echarts.ECharts | null>; ariaLabel?: string }> = ({ option, height, chartRef, ariaLabel }) => {
  const el = useRef<HTMLDivElement>(null);
  const inst = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!el.current) return undefined;
    const chart = echarts.init(el.current, undefined, { renderer: 'canvas' });
    inst.current = chart;
    if (chartRef) chartRef.current = chart;
    const onResize = () => chart.resize();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    observer?.observe(el.current);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      observer?.disconnect();
      chart.dispose();
      inst.current = null;
      if (chartRef) chartRef.current = null;
    };
  }, [chartRef]);

  useEffect(() => {
    inst.current?.setOption(option, true);
  }, [option]);

  useEffect(() => {
    inst.current?.resize();
  }, [height]);

  return <div ref={el} role="img" aria-label={ariaLabel} style={{ width: '100%', height }} />;
};

export const Card: React.FC<{ children: React.ReactNode; className?: string; id?: string }> = ({ children, className = '', id }) => (
  <div id={id} className={`-mx-4 border-y border-[#e3e8ef] bg-white sm:mx-0 sm:rounded-2xl sm:border ${className}`}>{children}</div>
);

export interface LegendItem {
  label: string;
  color: string;
  kind?: 'line' | 'dash' | 'dot' | 'box';
}

export const Legend: React.FC<{ items: LegendItem[] }> = ({ items }) => (
  <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 px-1 text-[12px] text-[#334155]">
    {items.map(item => (
      <span key={item.label} className="inline-flex items-center gap-1.5 whitespace-nowrap">
        {item.kind === 'box' ? (
          <span className="inline-block h-2.5 w-4 rounded-[2px]" style={{ background: item.color }} />
        ) : (
          <span
            className="inline-block w-5"
            style={{
              borderTopWidth: item.kind === 'line' || !item.kind ? 2 : 1.5,
              borderTopStyle: item.kind === 'dash' ? 'dashed' : item.kind === 'dot' ? 'dotted' : 'solid',
              borderTopColor: item.color,
            }}
          />
        )}
        {item.label}
      </span>
    ))}
  </div>
);

export const ChartCard: React.FC<{
  title: string;
  option: any;
  height: number;
  legend?: LegendItem[];
  caption?: React.ReactNode;
  footer?: React.ReactNode;
  below?: React.ReactNode;
  fileName?: string;
}> = ({ title, option, height, legend, caption, footer, below, fileName }) => {
  const chartRef = useRef<echarts.ECharts | null>(null);
  const download = () => {
    const chart = chartRef.current;
    if (!chart) return;
    const url = chart.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: '#fff' });
    const link = document.createElement('a');
    link.href = url;
    link.download = `${fileName || title}.png`;
    link.click();
  };
  return (
    <Card className="min-w-0 overflow-hidden">
      <div className="flex items-start justify-between gap-3 px-4 pb-1 pt-4 sm:px-6 sm:pt-5">
        <h3 className="text-[16px] font-bold leading-6 text-[#0f1a2e] sm:text-[17px]">{title}</h3>
        <button
          type="button"
          onClick={download}
          title="下载 PNG"
          aria-label={`下载 ${title} 图片`}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#dfe5ec] text-[#334155] transition hover:bg-[#f3f6fa]"
        >
          <Download size={15} />
        </button>
      </div>
      <div className="px-1 sm:px-3">
        <EChart option={option} height={height} chartRef={chartRef} ariaLabel={title} />
      </div>
      {legend?.length ? <Legend items={legend} /> : null}
      {below}
      {caption ? <p className="mx-4 mt-3 max-w-[640px] text-[13px] leading-[1.6] text-[#64748b] sm:mx-6">{caption}</p> : null}
      <div className="mx-4 mt-4 border-t border-[#edf1f5] py-3 text-[12px] text-[#64748b] sm:mx-6">
        {footer ?? '数据：1991–2020 气候常年值（NOAA GSOD 站点观测 · NASA POWER/MERRA-2 再分析）'}
      </div>
    </Card>
  );
};

/** 季节卡片：标题 / 时长 / 日期区间 / 12 个月迷你时间轴 / 说明 */
export const SeasonCard: React.FC<{
  title: string;
  run: Run | null;
  color: string;
  titleColor: string;
  note: React.ReactNode;
  emptyText?: string;
}> = ({ title, run, color, titleColor, note, emptyText = '全年不明显' }) => (
  <Card className="px-4 py-4 sm:px-5 sm:py-5">
    <div className="flex items-baseline justify-between gap-2">
      <span className="text-[14px] font-bold" style={{ color: titleColor }}>{title}</span>
      <span className="text-[12.5px] font-semibold text-[#64748b] tabular-nums">{run ? (run.all ? '全年' : `${runMonths(run)} 个月`) : '—'}</span>
    </div>
    <div className="mt-3 text-[19px] font-extrabold tracking-tight text-[#0f1a2e] sm:text-[20px]">{run ? runText(run) : emptyText}</div>
    <div className="relative mt-3 h-[7px] rounded-full bg-[#e9edf3]">
      {runSegments(run).map(([s, e]) => (
        <span
          key={`${s}-${e}`}
          className="absolute top-0 h-full rounded-full"
          style={{ left: `${(s / 365) * 100}%`, width: `${((e - s + 1) / 365) * 100}%`, background: color }}
        />
      ))}
    </div>
    <div className="mt-2 grid grid-cols-12 text-center text-[10px] text-[#94a3b8] tabular-nums">
      {MONTH_START.map((_s, i) => <span key={i}>{i + 1}</span>)}
    </div>
    <div className="mt-3 text-[13px] text-[#475569]">{note}</div>
  </Card>
);

export interface TableRow {
  label: string;
  marker?: string;
  values: string[];
  cellStyle?: (i: number) => React.CSSProperties | undefined;
  emphasize?: number[];
}

/** 逐月数据表：首列固定，所选月份整列高亮。 */
export const MonthTable: React.FC<{ title: string; rows: TableRow[]; selectedMonth: number; head?: string; onMonthClick?: (m: number) => void }> = ({ title, rows, selectedMonth, head = '', onMonthClick }) => (
  <Card className="min-w-0 overflow-hidden">
    <h3 className="px-4 pb-2 pt-4 text-[16px] font-bold text-[#0f1a2e] sm:px-6 sm:pt-5">{title}</h3>
    <div className="overflow-x-auto pb-3">
      <table className="w-full min-w-[760px] border-separate border-spacing-x-[3px] border-spacing-y-[4px] px-2 text-[13px] tabular-nums sm:px-4">
        <thead>
          <tr>
            <th className="sticky left-0 z-10 bg-white py-2 pl-2 pr-3 text-left text-[12px] font-semibold text-[#475569]">{head}</th>
            {MONTHS.map((m, i) => (
              <th
                key={m}
                onClick={onMonthClick ? () => onMonthClick(i + 1) : undefined}
                className={`rounded-t-md py-2 text-center text-[12px] font-semibold ${onMonthClick ? 'cursor-pointer' : ''} ${i + 1 === selectedMonth ? 'bg-[#fdf3d7] text-[#0f1a2e]' : 'text-[#475569] hover:text-[#0f1a2e]'}`}
              >
                {m}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.label}>
              <th className="sticky left-0 z-10 whitespace-nowrap bg-white py-1.5 pl-2 pr-3 text-left text-[13px] font-semibold text-[#1f2937]">
                {r.marker ? <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full align-[-1px]" style={{ background: r.marker }} /> : null}
                {r.label}
              </th>
              {r.values.map((v, i) => {
                const style = r.cellStyle?.(i);
                const strong = r.emphasize?.includes(i);
                return (
                  <td
                    key={i}
                    className={`whitespace-nowrap rounded-md px-1.5 py-1.5 text-center font-semibold text-[#1f2937] ${i + 1 === selectedMonth && !style ? 'bg-[#fdf3d7]' : ''}`}
                    style={{ ...style, ...(strong ? { boxShadow: 'inset 0 0 0 1.5px #9a3b2f' } : {}) }}
                  >
                    {v}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </Card>
);

export const SectionTitle: React.FC<{ id: string; children: React.ReactNode }> = ({ id, children }) => (
  <h2 id={id} className="spark-anchor mb-5 mt-12 text-[26px] font-extrabold tracking-tight text-[#0f1a2e] sm:mt-16 sm:text-[30px]">
    {children}
  </h2>
);

export const Prose: React.FC<{ children: React.ReactNode; hidden?: boolean }> = ({ children, hidden }) =>
  hidden ? null : <div className="spark-prose my-5 max-w-[680px] space-y-4 text-[15px] leading-[1.75] text-[#1f2937] sm:text-[15.5px]">{children}</div>;
