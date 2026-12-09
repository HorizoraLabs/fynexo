import React, { useEffect, useRef } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/Primitives';
import { sendIpc } from '@/lib/ipc';
import type { NewTabPrefs } from '@/lib/types';

const WALLPAPER_PRESETS = [
  { zh: '默认纯色', en: 'Minimal', val: '' },
  { zh: '深空极光', en: 'Aurora', val: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 45%, #311042 100%)' },
  { zh: '静谧深海', en: 'Ocean', val: 'linear-gradient(135deg, #082f49 0%, #0f172a 55%, #022c22 100%)' },
  { zh: '暮光紫霞', en: 'Twilight', val: 'linear-gradient(135deg, #2e1065 0%, #4c1d95 45%, #831843 100%)' },
  { zh: '森系暗绿', en: 'Forest', val: 'linear-gradient(135deg, #052e16 0%, #14532d 50%, #0f172a 100%)' },
  { zh: '暖阳落日', en: 'Sunset', val: 'linear-gradient(135deg, #431407 0%, #7c2d12 48%, #3b0764 100%)' },
];

interface CustomizerPanelProps {
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  nt: NewTabPrefs;
  zh: boolean;
  onPatch: (patch: Partial<NewTabPrefs>) => void;
}

export const CustomizerPanel: React.FC<CustomizerPanelProps> = ({
  open,
  onToggle,
  onClose,
  nt,
  zh,
  onPatch,
}) => {
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open, onClose]);

  const curWp = String(nt.background_image || '').trim();
  const curCols = Number(nt.shortcuts_columns) || 0;
  const curAlign = String(nt.content_align || 'center').toLowerCase();
  const curStyle = String(nt.shortcut_icon_style || 'favicon').toLowerCase();

  const chipCls = (active: boolean) =>
    `rounded-[var(--r-sm)] border px-2 py-0.5 text-[11px] font-medium cursor-pointer transition-colors ${
      active
        ? 'border-[var(--nt-accent)] bg-[var(--nt-accent-soft)] text-[var(--nt-fg)]'
        : 'border-[var(--nt-hairline)] bg-[color-mix(in_srgb,var(--nt-fg)_4%,transparent)] text-[var(--nt-dim)] hover:border-[var(--nt-hairline-hover)] hover:text-[var(--nt-fg)]'
    }`;

  return (
    <div ref={wrapRef} data-fnx="newtab-customizer" className="fixed bottom-5 right-5 z-50">
      {open && (
        <div
          role="dialog"
          aria-label={zh ? '定制起始页' : 'Customize Start Page'}
          className="mb-2.5 flex w-[312px] max-w-[calc(100vw-32px)] flex-col gap-3 rounded-[var(--r-xl)] border border-[var(--nt-hairline-hover)] bg-[color-mix(in_srgb,var(--nt-surface)_95%,transparent)] p-3.5 shadow-2xl backdrop-blur-md"
        >
          <div className="flex items-center justify-between border-b border-[var(--nt-hairline)] pb-2">
            <span className="text-[var(--t-sm)] font-semibold text-[var(--nt-fg)]">
              {zh ? '起始页实时定制' : 'Start Page Studio'}
            </span>
            <Button size="sm" variant="ghost" onClick={() => sendIpc({ type: 'NAVIGATE', url: 'fynexo://settings#sec-styles' })}>
              {zh ? '完整工作台' : 'Full Studio'}
            </Button>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-medium text-[var(--nt-dim)]">
              {zh ? '壁纸与渐变氛围' : 'Wallpaper & Ambience'}
            </span>
            <div className="flex flex-wrap gap-1">
              {WALLPAPER_PRESETS.map((wp) => (
                <button
                  key={wp.en}
                  type="button"
                  onClick={() => onPatch({ background_image: wp.val })}
                  className={chipCls(curWp === wp.val)}
                >
                  {zh ? wp.zh : wp.en}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] font-medium text-[var(--nt-dim)]">{zh ? '暗度 / 模糊' : 'Dim / Blur'}</span>
            <div className="flex w-[170px] items-center gap-2">
              <input
                type="range"
                min={0}
                max={90}
                step={5}
                value={nt.background_dim ?? 45}
                onChange={(e) => onPatch({ background_dim: Number(e.target.value) })}
                title={zh ? '背景暗度 %' : 'Wallpaper dim %'}
                className="w-full accent-[var(--nt-accent)] cursor-pointer"
              />
              <input
                type="range"
                min={0}
                max={24}
                step={1}
                value={nt.background_blur ?? 0}
                onChange={(e) => onPatch({ background_blur: Number(e.target.value) })}
                title={zh ? '背景模糊 px' : 'Wallpaper blur px'}
                className="w-full accent-[var(--nt-accent)] cursor-pointer"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[var(--nt-dim)]">{zh ? '网格列数' : 'Columns'}</span>
            <div className="flex flex-wrap gap-1">
              {[0, 3, 4, 5, 6].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => onPatch({ shortcuts_columns: c })}
                  className={chipCls(curCols === c)}
                >
                  {c === 0 ? (zh ? '自适应' : 'Auto') : String(c)}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-medium text-[var(--nt-dim)]">{zh ? '显示模块' : 'Modules'}</span>
            <div className="flex flex-wrap gap-1">
              <button type="button" onClick={() => onPatch({ show_clock: nt.show_clock === false })} className={chipCls(nt.show_clock !== false)}>
                {zh ? '时钟' : 'Clock'}
              </button>
              <button type="button" onClick={() => onPatch({ use_24h_clock: nt.use_24h_clock === false })} className={chipCls(nt.use_24h_clock !== false)}>
                24h
              </button>
              <button type="button" onClick={() => onPatch({ show_greeting: nt.show_greeting === false })} className={chipCls(nt.show_greeting !== false)}>
                {zh ? '问候' : 'Greeting'}
              </button>
              <button type="button" onClick={() => onPatch({ show_shortcuts: nt.show_shortcuts === false })} className={chipCls(nt.show_shortcuts !== false)}>
                {zh ? '常用' : 'Shortcuts'}
              </button>
              <button type="button" onClick={() => onPatch({ show_history: nt.show_history === false })} className={chipCls(nt.show_history !== false)}>
                {zh ? '最近' : 'Recent'}
              </button>
              <button type="button" onClick={() => onPatch({ show_notes_widget: !nt.show_notes_widget })} className={chipCls(!!nt.show_notes_widget)}>
                {zh ? '便签' : 'Notes'}
              </button>
              <button type="button" onClick={() => onPatch({ show_pomodoro_widget: !nt.show_pomodoro_widget })} className={chipCls(!!nt.show_pomodoro_widget)}>
                {zh ? '番茄钟' : 'Timer'}
              </button>
              <button type="button" onClick={() => onPatch({ show_stats_widget: !nt.show_stats_widget })} className={chipCls(!!nt.show_stats_widget)}>
                {zh ? '盾牌统计' : 'Shield'}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[var(--nt-dim)]">{zh ? '内容对齐' : 'Alignment'}</span>
            <div className="flex gap-1">
              {([
                ['top', zh ? '顶部' : 'Top'],
                ['center', zh ? '居中' : 'Center'],
                ['bottom', zh ? '底部' : 'Bottom'],
              ] as const).map(([k, lbl]) => (
                <button key={k} type="button" onClick={() => onPatch({ content_align: k })} className={chipCls(curAlign === k)}>
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[var(--nt-dim)]">{zh ? '快捷图标' : 'Tile Icons'}</span>
            <div className="flex gap-1">
              {([
                ['favicon', zh ? '网站图标' : 'Favicon'],
                ['monogram', zh ? '极简字母' : 'Monogram'],
                ['minimal', zh ? '素雅线框' : 'Minimal'],
              ] as const).map(([k, lbl]) => (
                <button key={k} type="button" onClick={() => onPatch({ shortcut_icon_style: k })} className={chipCls(curStyle === k)}>
                  {lbl}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onToggle}
          title={zh ? '定制起始页' : 'Customize Start Page'}
          className={`inline-flex h-[var(--ctrl-md)] items-center gap-1.5 rounded-full border px-3 text-[var(--t-xs)] font-medium transition-all cursor-pointer ${
            open
              ? 'border-[var(--nt-accent)] bg-[var(--nt-surface)] text-[var(--nt-fg)] opacity-100'
              : 'border-[var(--nt-hairline)] bg-[var(--nt-surface)]/80 text-[var(--nt-dim)] opacity-75 hover:opacity-100 hover:text-[var(--nt-fg)] hover:border-[var(--nt-accent)]'
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{zh ? '定制起始页' : 'Customize'}</span>
        </button>
      </div>
    </div>
  );
};
