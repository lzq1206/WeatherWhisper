import React from 'react';

export type UiMode = 'almanac' | 'classic';

interface UiModeSwitcherProps {
  mode: UiMode;
  onChange: (mode: UiMode) => void;
}

const OPTIONS: { id: UiMode; label: string; short: string }[] = [
  { id: 'almanac', label: '年鉴版（新）', short: '年鉴版' },
  { id: 'classic', label: '经典深色版', short: '经典版' },
];

/** 页面最上方的界面风格切换条；颜色随当前模式自适应。 */
const UiModeSwitcher: React.FC<UiModeSwitcherProps> = ({ mode, onChange }) => {
  const light = mode === 'almanac';
  return (
    <div
      className={
        light
          ? 'relative z-50 border-b border-[#e3e8ef] bg-[#eef2f7] text-[#475569]'
          : 'relative z-50 border-b border-white/10 bg-[#01040f] text-slate-400'
      }
    >
      <div className="mx-auto flex h-9 w-full max-w-[1440px] items-center justify-between gap-2 px-3 text-[12px] sm:px-5 lg:px-8">
        <span className="truncate">
          <span className="hidden sm:inline">界面风格：</span>
          <span className="sm:hidden">界面</span>
        </span>
        <div
          role="radiogroup"
          aria-label="切换界面风格"
          className={
            light
              ? 'inline-flex shrink-0 rounded-full border border-[#d6dde8] bg-white p-0.5'
              : 'inline-flex shrink-0 rounded-full border border-white/10 bg-white/[0.04] p-0.5'
          }
        >
          {OPTIONS.map(option => {
            const active = option.id === mode;
            const activeCls = light ? 'bg-[#1f2937] text-white' : 'bg-cyan-400/20 text-cyan-100';
            const idleCls = light ? 'text-[#475569] hover:text-[#0f1a2e]' : 'text-slate-400 hover:text-white';
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => !active && onChange(option.id)}
                className={`rounded-full px-3 py-[3px] font-semibold transition ${active ? activeCls : idleCls}`}
              >
                <span className="hidden sm:inline">{option.label}</span>
                <span className="sm:hidden">{option.short}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default UiModeSwitcher;
