import React, { useState } from 'react';
import {
   Code2,
   Download,
   ExternalLink,
   FolderOpen,
   Pin,
   Plus,
   Puzzle,
   Settings2,
   Trash2,
   Upload,
} from 'lucide-react';
import { Button, Input, Select, Switch } from '@/components/Primitives';
import { sendIpc } from '@/lib/ipc';
import type { AppConfig, SiteRule } from '@/lib/types';
import {
   ConfirmButton,
   GroupLabel,
   pickJsonFile,
   SectionHeader,
   useSettings,
} from '../SettingsContext';

const BUILTIN_MODULES: Array<{
   key: keyof AppConfig;
   nameZh: string;
   nameEn: string;
   descZh: string;
   descEn: string;
}> = [
   {
      key: 'ext_side_panel',
      nameZh: '侧边栏笔记与自定义面板',
      nameEn: 'Side Panel & Web Panels',
      descZh: '随时展开笔记、翻译或固定网页侧边栏（Alt+S）。',
      descEn: 'Quick scratchpad, tools, and pinned web panels (Alt+S).',
   },
   {
      key: 'ext_reader_mode',
      nameZh: '沉浸式阅读模式',
      nameEn: 'Reader Mode',
      descZh: '一键提取正文并应用护眼排版主题（Alt+R）。',
      descEn:
         'Distraction-free article reader with custom paper typography (Alt+R).',
   },
   {
      key: 'ext_yt_ad_skipper',
      nameZh: 'YouTube 广告自动跳过',
      nameEn: 'YouTube Ad Skipper',
      descZh: '自动加速并跳过视频前置与中插广告。',
      descEn: 'Auto-skips and mutes YouTube video ads.',
   },
   {
      key: 'ext_gh_harmonizer',
      nameZh: 'GitHub 视觉与代码增强',
      nameEn: 'GitHub Harmonizer',
      descZh: '同步主题色彩并增强仓库导航体验。',
      descEn: 'Harmonizes GitHub styling with your active theme.',
   },
   {
      key: 'ext_media_booster',
      nameZh: '影音倍速与画中画增强',
      nameEn: 'Media Booster',
      descZh: '为 HTML5 视频提供快捷键倍速、音量增强与画中画控制。',
      descEn: 'Speed controls, volume boost, and Picture-in-Picture shortcuts.',
   },
   {
      key: 'ext_userscript_engine',
      nameZh: 'ScriptForge 用户脚本引擎',
      nameEn: 'ScriptForge Userscript Engine',
      descZh: '支持油猴风格 .user.js 与 GM_* API 注入。',
      descEn: 'Tampermonkey-compatible .user.js & GM_* runtime.',
   },
   {
      key: 'ext_mouse_gestures',
      nameZh: '右键鼠标手势',
      nameEn: 'Mouse Gestures',
      descZh: '按住右键拖动快速执行后退、前进、开关标签等动作。',
      descEn: 'Hold right-click and drag to navigate or manage tabs.',
   },
];

const GM_TEMPLATE = `// ==UserScript==
// @name         My Custom Script
// @match        *://example.com/*
// @run-at       document-idle
// @grant        GM_addStyle
// ==/UserScript==

(function () {
  'use strict';
  GM_addStyle('body { scroll-behavior: smooth; }');
})();`;

export const ExtensionsSection: React.FC = () => {
   const {
      payload,
      config,
      siteRules,
      zh,
      isMobile,
      showToast,
      updateConfig,
      saveRules,
   } = useSettings();
   const [tab, setTab] = useState<'chrome' | 'builtin' | 'scripts'>(
      isMobile ? 'builtin' : 'chrome',
   );
   const [storeInput, setStoreInput] = useState('');
   const [unpackedDir, setUnpackedDir] = useState('');

   // Rule editor state
   const [editingRule, setEditingRule] = useState<SiteRule | null>(null);

   const chromeExts = payload.chrome_extensions ?? [];

   const handleImportCrx = () => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.crx,.zip';
      input.onchange = () => {
         const file = input.files?.[0];
         if (!file) return;
         const reader = new FileReader();
         reader.onload = () => {
            const res = String(reader.result || '');
            const b64 = res.includes(',') ? res.split(',')[1] : res;
            sendIpc({
               type: 'INSTALL_CHROME_EXT_FILE',
               filename: file.name || 'extension.crx',
               base64: b64,
            });
            showToast(
               zh ? `正在安装扩展：${file.name}` : `Installing ${file.name}...`,
            );
         };
         reader.readAsDataURL(file);
      };
      input.click();
   };

   const handleImportUserscript = () => {
      pickJsonFile((code, filename) => {
         const nameMatch = code.match(/\/\/\s*@name\s+(.+)/);
         const matchMatch = code.match(/\/\/\s*@match\s+(.+)/);
         const domain = matchMatch
            ? matchMatch[1]
                 .trim()
                 .replace(/^https?:\/\//, '')
                 .replace(/^\*:\/\//, '')
                 .split('/')[0]
            : '*';
         const rule: SiteRule = {
            id: `us_${Date.now().toString(36)}`,
            name: nameMatch
               ? nameMatch[1].trim()
               : filename.replace(/\.user\.js$/i, ''),
            domain,
            enabled: true,
            css: '',
            js: code,
            run_at: 'document-idle',
         };
         saveRules(
            [...siteRules, rule],
            zh ? `已导入脚本：${rule.name}` : `Imported script: ${rule.name}`,
         );
      }, '.js,.user.js,text/javascript,text/plain');
   };

   const saveRuleDraft = () => {
      if (!editingRule) return;
      let jsCode = editingRule.js || '';
      const desiredRunAt = editingRule.run_at || 'document-idle';
      if (jsCode.trim()) {
         if (/\/\/\s*@run-at\s+\S+/i.test(jsCode)) {
            jsCode = jsCode.replace(
               /\/\/\s*@run-at\s+\S+/i,
               `// @run-at ${desiredRunAt}`,
            );
         } else if (desiredRunAt !== 'document-idle') {
            jsCode = `// ==UserScript==\n// @run-at ${desiredRunAt}\n// ==/UserScript==\n${jsCode}`;
         }
      }
      const clean: SiteRule = {
         ...editingRule,
         js: jsCode,
         name:
            editingRule.name.trim() || (zh ? '未命名脚本' : 'Untitled Script'),
         domain: editingRule.domain.trim() || '*',
      };
      const exists = siteRules.some((r) => r.id === clean.id);
      const next = exists
         ? siteRules.map((r) => (r.id === clean.id ? clean : r))
         : [...siteRules, clean];
      saveRules(
         next,
         zh ? `已保存脚本：${clean.name}` : `Saved script: ${clean.name}`,
      );
      setEditingRule(null);
   };

   return (
      <div>
         <SectionHeader
            title={zh ? '扩展与用户脚本' : 'Extensions & Userscripts'}
            desc={
               zh
                  ? '管理 Chrome 原生扩展、轻量内置模块以及 ScriptForge 自定义 CSS/JS 注入脚本。'
                  : 'Manage native Chrome extensions, built-in zero-bloat modules, and ScriptForge userscripts.'
            }
         />

         {/* Sub-tabs */}
         <div className="mb-4 flex flex-wrap gap-1.5 border-b border-[var(--fnx-border)] pb-3">
            {!isMobile && (
               <button
                  type="button"
                  onClick={() => setTab('chrome')}
                  className={`cursor-pointer rounded-[var(--r-md)] border px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                     tab === 'chrome'
                        ? 'border-(--fnx-accent) bg-[var(--fnx-accent-bg)] text-(--fnx-accent)'
                        : 'border-[var(--fnx-border)] bg-[var(--fnx-panel)] text-[var(--fnx-secondary)] hover:text-[var(--fnx-fg)]'
                  }`}
               >
                  {zh
                     ? `Chrome 扩展 (${chromeExts.length})`
                     : `Chrome Extensions (${chromeExts.length})`}
               </button>
            )}
            <button
               type="button"
               onClick={() => setTab('builtin')}
               className={`cursor-pointer rounded-[var(--r-md)] border px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                  tab === 'builtin'
                     ? 'border-(--fnx-accent) bg-[var(--fnx-accent-bg)] text-(--fnx-accent)'
                     : 'border-[var(--fnx-border)] bg-[var(--fnx-panel)] text-[var(--fnx-secondary)] hover:text-[var(--fnx-fg)]'
               }`}
            >
               {zh ? '内置轻量模块' : 'Built-in Modules'}
            </button>
            <button
               type="button"
               onClick={() => setTab('scripts')}
               className={`cursor-pointer rounded-[var(--r-md)] border px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                  tab === 'scripts'
                     ? 'border-(--fnx-accent) bg-[var(--fnx-accent-bg)] text-(--fnx-accent)'
                     : 'border-[var(--fnx-border)] bg-[var(--fnx-panel)] text-[var(--fnx-secondary)] hover:text-[var(--fnx-fg)]'
               }`}
            >
               {zh
                  ? `用户脚本 / 规则 (${siteRules.length})`
                  : `Userscripts (${siteRules.length})`}
            </button>
         </div>

         {/* Tab 1: Chrome Native Extensions */}
         {tab === 'chrome' && !isMobile && (
            <div className="space-y-4">
               <div className="rounded-(--r-lg) border border-[var(--fnx-border)] bg-[var(--fnx-panel)] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                     <div>
                        <div className="text-[13px] font-medium text-[var(--fnx-fg)]">
                           {zh
                              ? '从 Chrome / Edge 商店安装'
                              : 'Install from Chrome / Edge Web Store'}
                        </div>
                        <div className="text-[11.5px] text-[var(--fnx-muted)]">
                           {zh
                              ? '粘贴商店链接或 32 位扩展 ID 一键下载安装。'
                              : 'Paste a Web Store URL or 32-char extension ID.'}
                        </div>
                     </div>
                     <Button
                        size="sm"
                        onClick={() =>
                           sendIpc({
                              type: 'NEW_TAB',
                              url: 'https://chromewebstore.google.com/',
                           })
                        }
                     >
                        <ExternalLink className="h-3.5 w-3.5" />
                        {zh ? '打开商店' : 'Web Store'}
                     </Button>
                  </div>
                  <div className="flex gap-2">
                     <Input
                        value={storeInput}
                        onChange={(e) => setStoreInput(e.target.value)}
                        placeholder="https://chromewebstore.google.com/detail/... or extension ID"
                        className="h-8 flex-1 font-mono text-[12px]"
                     />
                     <Button
                        size="sm"
                        variant="primary"
                        disabled={!storeInput.trim()}
                        onClick={() => {
                           sendIpc({
                              type: 'INSTALL_CHROME_EXT_STORE',
                              input: storeInput.trim(),
                           });
                           setStoreInput('');
                           showToast(
                              zh
                                 ? '正在从商店下载扩展…'
                                 : 'Downloading extension from store...',
                           );
                        }}
                     >
                        {zh ? '安装' : 'Install'}
                     </Button>
                  </div>

                  <div className="border-t border-[var(--fnx-border)] pt-3">
                     <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[12.5px] font-medium text-[var(--fnx-fg)]">
                           {zh
                              ? '导入本地 .crx / .zip 或解压目录'
                              : 'Import local .crx / .zip or unpacked folder'}
                        </span>
                        <div className="flex gap-1.5">
                           <Button size="sm" onClick={handleImportCrx}>
                              <Upload className="h-3.5 w-3.5" />
                              {zh ? '选择 .crx / .zip' : 'Import .crx / .zip'}
                           </Button>
                           <Button
                              size="sm"
                              onClick={() =>
                                 sendIpc({ type: 'OPEN_CHROME_EXT_DIR' })
                              }
                           >
                              <FolderOpen className="h-3.5 w-3.5" />
                              {zh ? '打开扩展目录' : 'Open folder'}
                           </Button>
                        </div>
                     </div>
                     <div className="flex gap-2">
                        <Input
                           value={unpackedDir}
                           onChange={(e) => setUnpackedDir(e.target.value)}
                           placeholder={
                              zh
                                 ? '粘贴包含 manifest.json 的解压目录路径…'
                                 : 'Path to unpacked extension folder...'
                           }
                           className="h-8 flex-1 font-mono text-[12px]"
                        />
                        <Button
                           size="sm"
                           disabled={!unpackedDir.trim()}
                           onClick={() => {
                              sendIpc({
                                 type: 'INSTALL_CHROME_EXT_DIR',
                                 path: unpackedDir.trim(),
                              });
                              setUnpackedDir('');
                           }}
                        >
                           {zh ? '加载目录' : 'Load folder'}
                        </Button>
                     </div>
                  </div>
               </div>

               <div className="space-y-2">
                  {chromeExts.length === 0 ? (
                     <div className="rounded-(--r-lg) border border-dashed border-[var(--fnx-border)] py-10 text-center text-[13px] text-[var(--fnx-muted)]">
                        {zh
                           ? '暂未安装任何 Chrome 扩展。'
                           : 'No Chrome extensions installed yet.'}
                     </div>
                  ) : (
                     chromeExts.map((ext) => (
                        <div
                           key={ext.id}
                           className="flex flex-wrap items-center justify-between gap-3 rounded-(--r-lg) border border-[var(--fnx-border)] bg-[var(--fnx-panel)] p-3.5"
                        >
                           <div className="flex min-w-0 flex-1 items-center gap-3">
                              {ext.icon_data_url ? (
                                 <img
                                    src={ext.icon_data_url}
                                    alt=""
                                    className="h-8 w-8 rounded-[var(--r-sm)]"
                                 />
                              ) : (
                                 <div className="flex h-8 w-8 items-center justify-center rounded-[var(--r-sm)] bg-[var(--fnx-surface)] text-(--fnx-accent)">
                                    <Puzzle className="h-4 w-4" />
                                 </div>
                              )}
                              <div className="min-w-0 flex-1">
                                 <div className="flex items-center gap-2">
                                    <span className="truncate text-[13.5px] font-medium text-[var(--fnx-fg)]">
                                       {ext.name}
                                    </span>
                                    {ext.version && (
                                       <span className="font-mono text-[11px] text-[var(--fnx-muted)]">
                                          v{ext.version}
                                       </span>
                                    )}
                                 </div>
                                 {ext.description && (
                                    <div className="truncate text-[12px] text-[var(--fnx-muted)]">
                                       {ext.description}
                                    </div>
                                 )}
                              </div>
                           </div>
                           <div className="flex shrink-0 items-center gap-1.5">
                              {(ext.popup_path || ext.popup) && (
                                 <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() =>
                                       sendIpc({
                                          type: 'OPEN_CHROME_EXT_POPUP',
                                          id: ext.id,
                                       })
                                    }
                                 >
                                    {zh ? '弹窗' : 'Popup'}
                                 </Button>
                              )}
                              {(ext.options_path || ext.options_page) && (
                                 <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() =>
                                       sendIpc({
                                          type: 'OPEN_CHROME_EXT_OPTIONS',
                                          id: ext.id,
                                       })
                                    }
                                 >
                                    <Settings2 className="h-3.5 w-3.5" />
                                 </Button>
                              )}
                              <Button
                                 size="sm"
                                 variant={ext.pinned ? 'primary' : 'ghost'}
                                 onClick={() =>
                                    sendIpc({
                                       type: 'PIN_CHROME_EXT',
                                       id: ext.id,
                                    })
                                 }
                                 title={zh ? '固定到工具栏' : 'Pin to toolbar'}
                              >
                                 <Pin className="h-3.5 w-3.5" />
                              </Button>
                              <Switch
                                 checked={Boolean(ext.enabled)}
                                 onChange={(enabled) =>
                                    sendIpc({
                                       type: 'TOGGLE_CHROME_EXT',
                                       id: ext.id,
                                       enabled,
                                    })
                                 }
                              />
                              <ConfirmButton
                                 label={zh ? '卸载' : 'Remove'}
                                 variant="ghost"
                                 onConfirm={() =>
                                    sendIpc({
                                       type: 'REMOVE_CHROME_EXT',
                                       id: ext.id,
                                    })
                                 }
                              />
                           </div>
                        </div>
                     ))
                  )}
               </div>
            </div>
         )}

         {/* Tab 2: Built-in Modules */}
         {tab === 'builtin' && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
               {BUILTIN_MODULES.map((m) => (
                  <div
                     key={m.key}
                     className="flex items-start justify-between gap-3 rounded-(--r-lg) border border-[var(--fnx-border)] bg-[var(--fnx-panel)] p-3.5"
                  >
                     <div className="min-w-0">
                        <div className="text-[13.5px] font-medium text-[var(--fnx-fg)]">
                           {zh ? m.nameZh : m.nameEn}
                        </div>
                        <div className="mt-0.5 text-[12px] leading-relaxed text-[var(--fnx-muted)]">
                           {zh ? m.descZh : m.descEn}
                        </div>
                     </div>
                     <Switch
                        checked={Boolean(config[m.key])}
                        onChange={(v) => updateConfig({ [m.key]: v })}
                     />
                  </div>
               ))}
            </div>
         )}

         {/* Tab 3: ScriptForge Userscripts / Rules */}
         {tab === 'scripts' && (
            <div className="space-y-4">
               <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                     <Button
                        size="sm"
                        variant="primary"
                        onClick={() =>
                           setEditingRule({
                              id: `rule_${Date.now().toString(36)}`,
                              name: '',
                              domain: '*',
                              enabled: true,
                              css: '',
                              js: '',
                              run_at: 'document-idle',
                           })
                        }
                     >
                        <Plus className="h-3.5 w-3.5" />
                        {zh ? '新建脚本 / CSS' : 'New Script'}
                     </Button>
                     <Button size="sm" onClick={handleImportUserscript}>
                        <Code2 className="h-3.5 w-3.5" />
                        {zh ? '导入 .user.js' : 'Import .user.js'}
                     </Button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                     <Button
                        size="sm"
                        onClick={() =>
                           pickJsonFile((json, filename) => {
                              sendIpc({
                                 type: 'IMPORT_RULES_JSON',
                                 json,
                                 filename,
                              });
                              showToast(
                                 zh ? '已导入脚本规则' : 'Imported rules',
                              );
                           })
                        }
                     >
                        <Upload className="h-3.5 w-3.5" />
                        {zh ? '导入 .json' : 'Import'}
                     </Button>
                     <Button
                        size="sm"
                        onClick={() => sendIpc({ type: 'EXPORT_RULES' })}
                     >
                        <Download className="h-3.5 w-3.5" />
                        {zh ? '导出 .json' : 'Export'}
                     </Button>
                     <ConfirmButton
                        label={zh ? '恢复默认' : 'Reset'}
                        onConfirm={() => sendIpc({ type: 'RESET_RULES' })}
                     />
                  </div>
               </div>

               {editingRule && (
                  <div className="space-y-3 rounded-(--r-lg) border border-(--fnx-accent)/50 bg-[var(--fnx-panel)] p-4">
                     <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        <Input
                           value={editingRule.name}
                           onChange={(e) =>
                              setEditingRule({
                                 ...editingRule,
                                 name: e.target.value,
                              })
                           }
                           placeholder={zh ? '脚本名称' : 'Script name'}
                           className="h-8 text-[12.5px]"
                        />
                        <Input
                           value={editingRule.domain}
                           onChange={(e) =>
                              setEditingRule({
                                 ...editingRule,
                                 domain: e.target.value,
                              })
                           }
                           placeholder="* or github.com"
                           className="h-8 font-mono text-[12px]"
                        />
                        <Select
                           value={editingRule.run_at || 'document-idle'}
                           onChange={(e) =>
                              setEditingRule({
                                 ...editingRule,
                                 run_at: e.target.value,
                              })
                           }
                           className="h-8"
                        >
                           <option value="document-start">
                              document-start
                           </option>
                           <option value="document-end">document-end</option>
                           <option value="document-idle">document-idle</option>
                        </Select>
                     </div>

                     <div>
                        <div className="mb-1 flex items-center justify-between text-[11.5px] text-[var(--fnx-secondary)]">
                           <span>{zh ? '注入 CSS' : 'Injected CSS'}</span>
                        </div>
                        <textarea
                           rows={3}
                           value={editingRule.css || ''}
                           onChange={(e) =>
                              setEditingRule({
                                 ...editingRule,
                                 css: e.target.value,
                              })
                           }
                           placeholder="body { ... }"
                           className="w-full rounded-[var(--r-md)] border border-[var(--fnx-border)] bg-[var(--fnx-surface)] p-2 font-mono text-[12px] text-[var(--fnx-fg)] outline-none focus:border-(--fnx-accent)"
                        />
                     </div>

                     <div>
                        <div className="mb-1 flex items-center justify-between text-[11.5px] text-[var(--fnx-secondary)]">
                           <span>
                              {zh ? '注入 JavaScript' : 'Injected JavaScript'}
                           </span>
                           <button
                              type="button"
                              onClick={() =>
                                 setEditingRule({
                                    ...editingRule,
                                    js: GM_TEMPLATE,
                                 })
                              }
                              className="cursor-pointer text-(--fnx-accent) hover:underline"
                           >
                              {zh ? '插入 GM_* 模板' : 'Insert GM_* template'}
                           </button>
                        </div>
                        <textarea
                           rows={6}
                           value={editingRule.js || ''}
                           onChange={(e) =>
                              setEditingRule({
                                 ...editingRule,
                                 js: e.target.value,
                              })
                           }
                           placeholder="// JS code..."
                           className="w-full rounded-[var(--r-md)] border border-[var(--fnx-border)] bg-[var(--fnx-surface)] p-2 font-mono text-[12px] text-[var(--fnx-fg)] outline-none focus:border-(--fnx-accent)"
                        />
                     </div>

                     <div className="flex justify-end gap-2">
                        <Button
                           size="sm"
                           variant="ghost"
                           onClick={() => setEditingRule(null)}
                        >
                           {zh ? '取消' : 'Cancel'}
                        </Button>
                        <Button
                           size="sm"
                           variant="primary"
                           onClick={saveRuleDraft}
                        >
                           {zh ? '保存脚本' : 'Save Script'}
                        </Button>
                     </div>
                  </div>
               )}

               <div className="space-y-2">
                  {siteRules.length === 0 ? (
                     <div className="rounded-(--r-lg) border border-dashed border-[var(--fnx-border)] py-8 text-center text-[13px] text-[var(--fnx-muted)]">
                        {zh
                           ? '暂无用户脚本或自定义站点样式规则。'
                           : 'No custom userscripts or site rules yet.'}
                     </div>
                  ) : (
                     siteRules.map((rule) => (
                        <div
                           key={rule.id}
                           className="flex flex-wrap items-center justify-between gap-2 rounded-(--r-lg) border border-[var(--fnx-border)] bg-[var(--fnx-panel)] px-3.5 py-2.5"
                        >
                           <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                 <span className="truncate text-[13px] font-medium text-[var(--fnx-fg)]">
                                    {rule.name || rule.id}
                                 </span>
                                 <span className="rounded bg-[var(--fnx-surface)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--fnx-muted)]">
                                    {rule.domain}
                                 </span>
                              </div>
                           </div>
                           <div className="flex shrink-0 items-center gap-1.5">
                              <Switch
                                 checked={Boolean(rule.enabled)}
                                 onChange={(enabled) => {
                                    const next = siteRules.map((r) =>
                                       r.id === rule.id ? { ...r, enabled } : r,
                                    );
                                    saveRules(next);
                                 }}
                              />
                              <Button
                                 size="sm"
                                 variant="ghost"
                                 onClick={() => setEditingRule(rule)}
                              >
                                 {zh ? '编辑' : 'Edit'}
                              </Button>
                              <Button
                                 size="sm"
                                 variant="ghost"
                                 onClick={() => {
                                    saveRules(
                                       siteRules.filter(
                                          (r) => r.id !== rule.id,
                                       ),
                                    );
                                    showToast(
                                       zh ? '已删除规则' : 'Deleted script',
                                    );
                                 }}
                              >
                                 <Trash2 className="h-3.5 w-3.5 text-[var(--fnx-muted)] hover:text-[#f87171]" />
                              </Button>
                           </div>
                        </div>
                     ))
                  )}
               </div>
            </div>
         )}
      </div>
   );
};
