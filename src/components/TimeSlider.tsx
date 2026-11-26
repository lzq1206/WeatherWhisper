import React from 'react';

const MONTHS = [
  '1月', '2月', '3月', '4月', '5月', '6月',
  '7月', '8月', '9月', '10月', '11月', '12月',
];

interface Props {
  currentMonth: number;
  onChange: (month: number) => void;
}

const TimeSlider: React.FC<Props> = ({ currentMonth, onChange }) => {
  const month = Math.min(Math.max(currentMonth, 1), 12);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-12 sm:gap-2">
        {MONTHS.map((label, i) => {
          const value = i + 1;
          const active = value === month;
          return (
            <button
              key={label}
              type="button"
              onClick={() => onChange(value)}
              aria-pressed={active}
              className={`min-h-[38px] rounded-xl border px-1.5 py-2 text-xs font-medium tabular-nums transition-all duration-200 sm:text-sm ${
                active
                  ? 'border-cyan-400/50 bg-cyan-400/20 text-white shadow-[0_0_14px_rgba(34,211,238,.2)]'
                  : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/10 hover:text-white active:scale-[0.98]'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2.5 px-0.5">
        <span className="shrink-0 whitespace-nowrap text-[11px] text-slate-400 tabular-nums">1月</span>
        <input
          type="range"
          min="1"
          max="12"
          step="1"
          value={month}
          onChange={e => onChange(parseInt(e.target.value, 10))}
          className="h-2 w-full cursor-pointer accent-cyan-400"
          aria-label="选择月份"
        />
        <span className="shrink-0 whitespace-nowrap text-[11px] text-slate-400 tabular-nums">12月</span>
      </div>
    </div>
  );
};

export default TimeSlider;
