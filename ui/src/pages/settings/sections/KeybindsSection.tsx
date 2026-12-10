import React, { useEffect, useState } from 'react';
import { Download, Keyboard, RotateCcw, Upload } from 'lucide-react';
import { Button } from '@/components/Primitives';
import { sendIpc } from '@/lib/ipc';
import {
   ConfirmButton,
   GroupLabel,
   pickJsonFile,
   SectionHeader,
   useSettings,
} from '../SettingsContext';

const DEFAULT_KEYBINDS: Record<string, string> = {
   omnibox: 'Ctrl+L',
   new_tab: 'Ctrl+T',
   close_tab: 'Ctrl+W',
   reopen_closed_tab: 'Ctrl+Shift+T',
   next_tab: 'Ctrl+Tab',
   prev_tab: 'Ctrl+Shift+Tab',
   reload: 'Ctrl+R',
   go_back: 'Alt+ArrowLeft',
   go_forward: 'Alt+ArrowRight',
   toggle_side_panel: 'Alt+S',
   pin_tab: 'Alt+P',
   mute_tab: 'Alt+M',
   devtools: 'F12',
   dev_drawer: 'Ctrl+Shift+J',
   new_window: 'Ctrl+N',
   new_incognito_window: 'Ctrl+Shift+N',
   boss_key: 'Alt+Shift+H',
   bookmark_page: 'Ctrl+D',
   find_in_page: 'Ctrl+F',
   reader_mode: 'Alt+R',
   force_dark: 'Alt+Shift+D',
   fullscreen: 'F11',
   preferences: 'Ctrl+,',
   zoom_in: 'Ctrl+=',
   zoom_out: 'Ctrl+-',
   zoom_reset: 'Ctrl+0',
};

const KEYBIND_LABELS: Array<{ key: string; zh: string; en: string }> = [
   { key: 'omnibox', zh: '聚焦地址栏 / 搜索', en: 'Focus Address Bar' },
   { key: 'new_tab', zh: '新建标签页', en: 'New Tab' },
   { key: 'close_tab', zh: '关闭当前标签页', en: 'Close Active Tab' },
   {
      key: 'reopen_closed_tab',
      zh: '恢复最近关闭的标签页',
      en: 'Reopen Closed Tab',
   },
   { key: 'next_tab', zh: '切换到下一个标签页', en: 'Next Tab' },
   { key: 'prev_tab', zh: '切换到上一个标签页', en: 'Previous Tab' },
   { key: 'reload', zh: '刷新当前页面', en: 'Reload Page' },
   { key: 'go_back', zh: '后退', en: 'Go Back' },
   { key: 'go_forward', zh: '前进', en: 'Go Forward' },
   { key: 'toggle_side_panel', zh: '切换侧边栏', en: 'Toggle Side Panel' },
   { key: 'pin_tab', zh: '固定 / 取消固定标签', en: 'Pin / Unpin Tab' },
   { key: 'mute_tab', zh: '静音 / 取消静音标签', en: 'Mute / Unmute Tab' },
   { key: 'bookmark_page', zh: '收藏当前页面', en: 'Bookmark Page' },
   { key: 'find_in_page', zh: '页内查找', en: 'Find in Page' },
   { key: 'reader_mode', zh: '切换阅读模式', en: 'Toggle Reader Mode' },
   { key: 'force_dark', zh: '强制网页深色', en: 'Toggle Force Dark' },
   { key: 'devtools', zh: '开发者工具', en: 'Developer Tools' },
   { key: 'dev_drawer', zh: '开发者抽屉', en: 'Developer Drawer' },
   { key: 'new_window', zh: '新建窗口', en: 'New Window' },
   {
      key: 'new_incognito_window',
      zh: '新建无痕窗口',
      en: 'New InPrivate Window',
   },
   { key: 'boss_key', zh: '老板键（一键隐藏）', en: 'Boss Key (Quick Hide)' },
   { key: 'fullscreen', zh: '切换全屏', en: 'Toggle Fullscreen' },
   { key: 'preferences', zh: '打开偏好设置', en: 'Open Preferences' },
   { key: 'zoom_in', zh: '放大页面', en: 'Zoom In' },
   { key: 'zoom_out', zh: '缩小页面', en: 'Zoom Out' },
   { key: 'zoom_reset', zh: '重置页面缩放', en: 'Reset Zoom' },
];

const BUILTIN_SHORTCUTS: Array<{ keys: string; zh: string; en: string }> = [
   {
      keys: 'Ctrl+K',
      zh: '打开命令面板（快速跳转与宏命令）',
      en: 'Command Palette',
   },
   { keys: 'Ctrl+H', zh: '打开历史记录', en: 'Open History' },
   { keys: 'Ctrl+J', zh: '打开下载管理', en: 'Open Downloads' },
   { keys: 'Ctrl+Shift+B', zh: '打开书签管理器', en: 'Open Bookmarks' },
   { keys: 'Ctrl+1..8', zh: '快速跳转第 1–8 个标签页', en: 'Jump to tab 1–8' },
   { keys: 'Ctrl+9', zh: '跳转至最后一个标签页', en: 'Jump to last tab' },
];

export const KeybindsSection: React.FC = () => {
   const { keybinds, zh, saveKeybinds, showToast } = useSettings();
   const [recordingKey, setRecordingKey] = useState<string | null>(null);

   useEffect(() => {
      window.__fynexo_recording_keybind__ = Boolean(recordingKey);
      if (!recordingKey) return;

      const onKeyDown = (e: KeyboardEvent) => {
         e.preventDefault();
         e.stopPropagation();
         if (e.key === 'Escape') {
            setRecordingKey(null);
            return;
         }
         if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return;

         const parts: string[] = [];
         if (e.ctrlKey || e.metaKey) parts.push('Ctrl');
         if (e.altKey) parts.push('Alt');
         if (e.shiftKey && e.key !== '+' && e.key !== '=') parts.push('Shift');

         let k = e.key;
         if (k === ' ') k = 'Space';
         else if (k.length === 1) k = k.toUpperCase();
         parts.push(k);

         const combo = parts.join('+');
         const next = {
            ...DEFAULT_KEYBINDS,
            ...keybinds,
            [recordingKey]: combo,
         };
         const conflictKey = Object.keys(next).find(
            (other) =>
               other !== recordingKey &&
               next[other].toLowerCase() === combo.toLowerCase(),
         );
         const conflictMeta = conflictKey
            ? KEYBIND_LABELS.find((item) => item.key === conflictKey)
            : undefined;
         const conflictName = conflictMeta
            ? zh
               ? conflictMeta.zh
               : conflictMeta.en
            : conflictKey;
         setRecordingKey(null);
         saveKeybinds(
            next,
            conflictKey
               ? zh
                  ? `已绑定 ${combo}（注意：与「${conflictName}」快捷键冲突）`
                  : `Bound ${combo} (Warning: conflicts with ${conflictName})`
               : zh
                 ? `已绑定快捷键：${combo}`
                 : `Bound shortcut: ${combo}`,
         );
      };

      window.addEventListener('keydown', onKeyDown, true);
      return () => {
         window.__fynexo_recording_keybind__ = false;
         window.removeEventListener('keydown', onKeyDown, true);
      };
   }, [recordingKey, keybinds, saveKeybinds, zh]);

   return (
      <div>
         <SectionHeader
            title={zh ? '桌面快捷键' : 'Keybinds'}
            desc={
               zh
                  ? '点击任意快捷键按钮后直接按下新的组合键即可录制，按 Esc 取消录制。'
                  : 'Click any binding and press a new key combination to record. Press Esc to cancel.'
            }
            actions={
               <>
                  <Button
                     size="sm"
                     onClick={() =>
                        pickJsonFile((json, filename) => {
                           sendIpc({
                              type: 'IMPORT_KEYBINDS_JSON',
                              json,
                              filename,
                           });
                           showToast(
                              zh ? '已导入快捷键配置' : 'Imported keybinds',
                           );
                        })
                     }
                  >
                     <Upload className="h-3.5 w-3.5" />
                     {zh ? '导入 .json' : 'Import'}
                  </Button>
                  <Button
                     size="sm"
                     onClick={() => sendIpc({ type: 'EXPORT_KEYBINDS' })}
                  >
                     <Download className="h-3.5 w-3.5" />
                     {zh ? '导出 .json' : 'Export'}
                  </Button>
                  <ConfirmButton
                     label={zh ? '全部恢复默认' : 'Reset defaults'}
                     onConfirm={() => {
                        sendIpc({ type: 'RESET_KEYBINDS' });
                        showToast(
                           zh
                              ? '已恢复全部默认快捷键'
                              : 'Reset all keybinds to defaults',
                        );
                     }}
                  />
               </>
            }
         />

         <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {KEYBIND_LABELS.map((item) => {
               const curVal =
                  keybinds[item.key] || DEFAULT_KEYBINDS[item.key] || '';
               const defVal = DEFAULT_KEYBINDS[item.key] || '';
               const isRec = recordingKey === item.key;
               const isCustom = Boolean(defVal && curVal && curVal !== defVal);
               return (
                  <div
                     key={item.key}
                     className="flex items-center justify-between gap-2 rounded-[var(--r-md)] border border-[var(--fnx-border)] bg-[var(--fnx-panel)] px-3 py-2.5"
                  >
                     <span className="truncate text-[13px] text-[var(--fnx-fg)]">
                        {zh ? item.zh : item.en}
                     </span>
                     <div className="flex shrink-0 items-center gap-1.5">
                        <button
                           type="button"
                           onClick={() =>
                              setRecordingKey(isRec ? null : item.key)
                           }
                           className={`inline-flex h-7 min-w-[84px] cursor-pointer items-center justify-center rounded-[var(--r-sm)] border px-2 font-mono text-[11.5px] transition-colors ${
                              isRec
                                 ? 'border-(--fnx-accent) bg-[var(--fnx-accent-bg)] text-(--fnx-accent)'
                                 : 'border-[var(--fnx-border)] bg-[var(--fnx-surface)] text-[var(--fnx-fg)] hover:border-[var(--fnx-border-hover)]'
                           }`}
                        >
                           {isRec
                              ? zh
                                 ? '请按键…'
                                 : 'Press keys…'
                              : curVal || '—'}
                        </button>
                        {isCustom && !isRec && (
                           <button
                              type="button"
                              onClick={() => {
                                 const next = {
                                    ...DEFAULT_KEYBINDS,
                                    ...keybinds,
                                    [item.key]: defVal,
                                 };
                                 saveKeybinds(
                                    next,
                                    zh
                                       ? `已恢复默认：${defVal}`
                                       : `Reset to default: ${defVal}`,
                                 );
                              }}
                              className="cursor-pointer rounded p-1 text-[var(--fnx-muted)] hover:bg-[var(--fnx-hover)] hover:text-[var(--fnx-fg)]"
                              title={
                                 zh
                                    ? `恢复默认：${defVal}`
                                    : `Reset to ${defVal}`
                              }
                           >
                              <RotateCcw className="h-3.5 w-3.5" />
                           </button>
                        )}
                     </div>
                  </div>
               );
            })}
         </div>

         <GroupLabel>
            {zh
               ? '内置浏览器标准快捷键'
               : 'Built-in Standard Browser Shortcuts'}
         </GroupLabel>
         <div className="grid grid-cols-1 gap-2 rounded-(--r-lg) border border-[var(--fnx-border)] bg-[var(--fnx-panel)] p-3.5 sm:grid-cols-2">
            {BUILTIN_SHORTCUTS.map((s) => (
               <div
                  key={s.keys}
                  className="flex items-center justify-between gap-2 text-[12.5px]"
               >
                  <span className="inline-flex items-center gap-1.5 text-[var(--fnx-secondary)]">
                     <Keyboard className="h-3.5 w-3.5 text-[var(--fnx-muted)]" />
                     {zh ? s.zh : s.en}
                  </span>
                  <kbd className="rounded border border-[var(--fnx-border)] bg-[var(--fnx-surface)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--fnx-fg)]">
                     {s.keys}
                  </kbd>
               </div>
            ))}
         </div>
      </div>
   );
};
