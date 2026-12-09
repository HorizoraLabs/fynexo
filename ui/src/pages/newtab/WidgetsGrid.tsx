import React, { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/Primitives';
import { sendIpc } from '@/lib/ipc';
import type { AppConfig, NewTabPrefs } from '@/lib/types';

interface WidgetsGridProps {
   nt: NewTabPrefs;
   config: AppConfig;
   blockedAds: number;
   bookmarksCount: number;
   zh: boolean;
   onPatchNotes: (text: string) => void;
   onToast: (msg: string) => void;
}

export const WidgetsGrid: React.FC<WidgetsGridProps> = ({
   nt,
   config,
   blockedAds,
   bookmarksCount,
   zh,
   onPatchNotes,
   onToast,
}) => {
   const showNotes = !!nt.show_notes_widget;
   const showPomo = !!nt.show_pomodoro_widget;
   const showStats = !!nt.show_stats_widget;

   const [notes, setNotes] = useState(String(nt.notes_text || ''));
   const [notesSaving, setNotesSaving] = useState(false);
   const notesTimerRef = useRef<number | null>(null);

   const [pomoMins, setPomoMins] = useState(25);
   const [remainSec, setRemainSec] = useState(25 * 60);
   const [running, setRunning] = useState(false);

   useEffect(() => {
      setNotes(String(nt.notes_text || ''));
   }, [nt.notes_text]);

   useEffect(() => {
      if (!running) return;
      const id = window.setInterval(() => {
         setRemainSec((prev) => {
            if (prev > 1) return prev - 1;
            setRunning(false);
            onToast(
               zh
                  ? '番茄钟计时完成，休息一下吧！'
                  : 'Pomodoro timer complete — take a break!',
            );
            return 0;
         });
      }, 1000);
      return () => window.clearInterval(id);
   }, [running, zh, onToast]);

   if (!showNotes && !showPomo && !showStats) return null;

   const handleNotesChange = (next: string) => {
      setNotes(next);
      setNotesSaving(true);
      if (notesTimerRef.current !== null)
         window.clearTimeout(notesTimerRef.current);
      notesTimerRef.current = window.setTimeout(() => {
         notesTimerRef.current = null;
         onPatchNotes(next);
         setNotesSaving(false);
      }, 420);
   };

   const thId = String(config.theme || 'dark').toLowerCase();
   const zhThemeMap: Record<string, string> = {
      dark: '暗夜',
      light: '浅色',
      oled: '纯黑',
      nord: '北欧',
      matrix: '黑客绿',
      twilight: '暮光',
      forest: '森林',
      sunset: '落日',
   };
   const themeLabel = zh
      ? zhThemeMap[thId] || thId
      : thId.charAt(0).toUpperCase() + thId.slice(1);

   const mm = String(Math.floor(remainSec / 60)).padStart(2, '0');
   const ss = String(remainSec % 60).padStart(2, '0');

   return (
      <section
         data-fnx="newtab-widgets"
         className="grid w-full grid-cols-1 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(210px,1fr))]"
      >
         {showNotes && (
            <div className="flex flex-col gap-2 rounded-(--r-lg) border border-[var(--nt-hairline)] bg-[var(--nt-surface)] p-3.5">
               <div className="flex items-center justify-between">
                  <span className="text-[var(--t-xs)] font-semibold text-[var(--nt-fg)]">
                     {zh ? '快捷便签' : 'Quick Notes'}
                  </span>
                  <span className="text-[var(--t-2xs)] text-[var(--nt-faint)]">
                     {notesSaving
                        ? zh
                           ? '保存中...'
                           : 'Saving...'
                        : zh
                          ? '已同步'
                          : 'Saved'}
                  </span>
               </div>
               <textarea
                  value={notes}
                  onChange={(e) => handleNotesChange(e.target.value)}
                  spellCheck={false}
                  placeholder={
                     zh
                        ? '随手记录想法、临时链接或待办事项...'
                        : 'Jot down quick notes, links, or to-dos...'
                  }
                  className="min-h-[84px] w-full resize-none rounded-[var(--r-md)] border border-[var(--nt-hairline)] bg-[var(--nt-bg)] p-2.5 text-[var(--t-xs)] text-[var(--nt-fg)] placeholder:text-[var(--nt-faint)] outline-none focus:border-[var(--nt-accent)]"
               />
            </div>
         )}

         {showPomo && (
            <div className="flex flex-col justify-between gap-2 rounded-(--r-lg) border border-[var(--nt-hairline)] bg-[var(--nt-surface)] p-3.5">
               <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--t-xs)] font-semibold text-[var(--nt-fg)]">
                     {zh ? '专注番茄钟' : 'Focus Timer'}
                  </span>
                  <div className="flex items-center gap-1">
                     {[25, 15, 5].map((m) => (
                        <button
                           key={m}
                           type="button"
                           onClick={() => {
                              setRunning(false);
                              setPomoMins(m);
                              setRemainSec(m * 60);
                           }}
                           className={`rounded-[var(--r-sm)] border px-2 py-0.5 text-[var(--t-2xs)] font-medium cursor-pointer transition-colors ${
                              pomoMins === m
                                 ? 'border-[var(--nt-accent)] bg-[var(--nt-accent-soft)] text-[var(--nt-fg)]'
                                 : 'border-[var(--nt-hairline)] text-[var(--nt-faint)] hover:text-[var(--nt-fg)]'
                           }`}
                        >
                           {m}m
                        </button>
                     ))}
                  </div>
               </div>
               <div className="flex items-center justify-between py-2">
                  <span className="font-mono text-2xl font-semibold tracking-tight text-[var(--nt-fg)] tabular-nums">
                     {remainSec === 0
                        ? zh
                           ? '完成!'
                           : 'Done!'
                        : `${mm}:${ss}`}
                  </span>
                  <div className="flex items-center gap-1.5">
                     <Button
                        size="sm"
                        variant="primary"
                        onClick={() => {
                           if (remainSec <= 0) setRemainSec(pomoMins * 60);
                           setRunning((r) => !r);
                        }}
                     >
                        {running
                           ? zh
                              ? '暂停'
                              : 'Pause'
                           : zh
                             ? '开始'
                             : 'Start'}
                     </Button>
                     <Button
                        size="sm"
                        onClick={() => {
                           setRunning(false);
                           setRemainSec(pomoMins * 60);
                        }}
                     >
                        {zh ? '重置' : 'Reset'}
                     </Button>
                  </div>
               </div>
            </div>
         )}

         {showStats && (
            <div className="flex flex-col justify-between gap-2 rounded-(--r-lg) border border-[var(--nt-hairline)] bg-[var(--nt-surface)] p-3.5">
               <div className="flex items-center justify-between">
                  <span className="text-[var(--t-xs)] font-semibold text-[var(--nt-fg)]">
                     {zh ? '安全与状态' : 'Session Shield'}
                  </span>
                  <Button
                     size="sm"
                     variant="ghost"
                     onClick={() =>
                        sendIpc({
                           type: 'NAVIGATE',
                           url: 'fynexo://settings#sec-styles',
                        })
                     }
                  >
                     {zh ? '工作台' : 'Studio'}
                  </Button>
               </div>
               <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                  <div className="rounded-[var(--r-md)] bg-[var(--nt-bg)] py-2">
                     <div className="font-mono text-[var(--t-lg)] font-semibold text-[var(--nt-fg)]">
                        {blockedAds}
                     </div>
                     <div className="text-[var(--t-2xs)] text-[var(--nt-dim)]">
                        {zh ? '已拦截广告' : 'Ads Blocked'}
                     </div>
                  </div>
                  <div className="rounded-[var(--r-md)] bg-[var(--nt-bg)] py-2">
                     <div className="font-mono text-[var(--t-lg)] font-semibold text-[var(--nt-fg)]">
                        {bookmarksCount}
                     </div>
                     <div className="text-[var(--t-2xs)] text-[var(--nt-dim)]">
                        {zh ? '常用网站' : 'Shortcuts'}
                     </div>
                  </div>
                  <div className="rounded-[var(--r-md)] bg-[var(--nt-bg)] py-2">
                     <div className="truncate px-1 text-[var(--t-md)] font-semibold text-[var(--nt-fg)]">
                        {themeLabel}
                     </div>
                     <div className="text-[var(--t-2xs)] text-[var(--nt-dim)]">
                        {zh ? '当前主题' : 'Theme'}
                     </div>
                  </div>
               </div>
            </div>
         )}
      </section>
   );
};
