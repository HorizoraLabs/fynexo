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
import {
   Button,
   Input,
   Select,
   SettingRow,
   Switch,
} from '@/components/Primitives';
import { sendIpc } from '@/lib/ipc';
import type { AppConfig, SiteRule } from '@/lib/types';
import {
   ConfirmButton,
   pickJsonFile,
   SectionHeader,
   SegmentedControl,
   SettingCard,
   useSettings,
} from '../SettingsContext';
import { translate } from '@/lib/i18n';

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
               translate(zh, 'settings.extensions.installing', { v0: file.name }),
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
            translate(zh, 'settings.extensions.imported_script', { v0: rule.name }),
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
            editingRule.name.trim() || (translate(zh, 'settings.extensions.untitled_script')),
         domain: editingRule.domain.trim() || '*',
      };
      const exists = siteRules.some((r) => r.id === clean.id);
      const next = exists
         ? siteRules.map((r) => (r.id === clean.id ? clean : r))
         : [...siteRules, clean];
      saveRules(
         next,
         translate(zh, 'settings.extensions.saved_script', { v0: clean.name }),
      );
      setEditingRule(null);
   };

   return (
      <div>
         <SectionHeader
            title={translate(zh, 'settings.extensions.extensions_userscripts')}
         />

         {/* Sub-tabs */}
         <div className="mb-5">
            <SegmentedControl
               value={tab}
               options={[
                  ...(!isMobile
                     ? [
                          {
                             value: 'chrome' as const,
                             label: translate(
                                zh,
                                'settings.extensions.chrome_extensions',
                                { v0: chromeExts.length },
                             ),
                          },
                       ]
                     : []),
                  {
                     value: 'builtin' as const,
                     label: translate(
                        zh,
                        'settings.extensions.built_in_modules',
                     ),
                  },
                  {
                     value: 'scripts' as const,
                     label: translate(zh, 'settings.extensions.userscripts', {
                        v0: siteRules.length,
                     }),
                  },
               ]}
               onChange={(v) => setTab(v)}
            />
         </div>

         {/* Tab 1: Chrome Native Extensions */}
         {tab === 'chrome' && !isMobile && (
            <div className="space-y-4">
               <div className="space-y-3 rounded-[10px] border border-(--fnx-hairline) bg-(--fnx-panel)/88 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                     <div>
                        <div className="text-[13px] font-medium text-(--fnx-fg)">
                           {translate(zh, 'settings.extensions.install_from_chrome_edge_web_store')}
                        </div>
                        <div className="text-[11.5px] text-(--fnx-muted)">
                           {translate(zh, 'settings.extensions.paste_a_web_store_url_or_32_char_extension')}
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
                        {translate(zh, 'settings.extensions.web_store')}
                     </Button>
                  </div>
                  <div className="flex items-center gap-2">
                     <Input
                        value={storeInput}
                        onChange={(e) => setStoreInput(e.target.value)}
                        placeholder="https://chromewebstore.google.com/detail/... or extension ID"
                        className="h-8 flex-1 font-mono text-[12px]"
                     />
                     <Button
                        variant="primary"
                        disabled={!storeInput.trim()}
                        onClick={() => {
                           sendIpc({
                              type: 'INSTALL_CHROME_EXT_STORE',
                              input: storeInput.trim(),
                           });
                           setStoreInput('');
                           showToast(
                              translate(zh, 'settings.extensions.downloading_extension_from_store'),
                           );
                        }}
                     >
                        {translate(zh, 'settings.extensions.install')}
                     </Button>
                  </div>

                  <div className="border-t border-(--fnx-hairline) pt-3">
                     <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[12.5px] font-medium text-(--fnx-fg)">
                           {translate(zh, 'settings.extensions.import_local_crx_zip_or_unpacked_folder')}
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                           <Button size="sm" onClick={handleImportCrx}>
                              <Upload className="h-3.5 w-3.5" />
                              {translate(zh, 'settings.extensions.import_crx_zip')}
                           </Button>
                           <Button
                              size="sm"
                              onClick={() =>
                                 sendIpc({ type: 'OPEN_CHROME_EXT_DIR' })
                              }
                           >
                              <FolderOpen className="h-3.5 w-3.5" />
                              {translate(zh, 'settings.extensions.open_folder')}
                           </Button>
                        </div>
                     </div>
                     <div className="flex items-center gap-2">
                        <Input
                           value={unpackedDir}
                           onChange={(e) => setUnpackedDir(e.target.value)}
                           placeholder={
                              translate(zh, 'settings.extensions.path_to_unpacked_extension_folder')
                           }
                           className="h-8 flex-1 font-mono text-[12px]"
                        />
                        <Button
                           disabled={!unpackedDir.trim()}
                           onClick={() => {
                              sendIpc({
                                 type: 'INSTALL_CHROME_EXT_DIR',
                                 path: unpackedDir.trim(),
                              });
                              setUnpackedDir('');
                           }}
                        >
                           {translate(zh, 'settings.extensions.load_folder')}
                        </Button>
                     </div>
                  </div>
               </div>

               <div className="divide-y divide-(--fnx-hairline) rounded-[10px] border border-(--fnx-hairline) bg-(--fnx-panel)/88 px-4">
                  {chromeExts.length === 0 ? (
                     <div className="py-10 text-center text-[13px] text-(--fnx-muted)">
                        {translate(zh, 'settings.extensions.no_chrome_extensions_installed_yet')}
                     </div>
                  ) : (
                     chromeExts.map((ext) => (
                        <div
                           key={ext.id}
                           className="flex flex-wrap items-center justify-between gap-3 py-3"
                        >
                           <div className="flex min-w-[200px] flex-1 items-center gap-3">
                              {ext.icon_data_url ? (
                                 <img
                                    src={ext.icon_data_url}
                                    alt=""
                                    className="h-8 w-8 shrink-0 rounded-[var(--r-sm)]"
                                 />
                              ) : (
                                 <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--r-sm)] bg-(--fnx-surface) text-(--fnx-accent)">
                                    <Puzzle className="h-4 w-4" />
                                 </div>
                              )}
                              <div className="min-w-0 flex-1">
                                 <div className="flex items-center gap-2">
                                    <span className="truncate text-[13.5px] font-medium text-(--fnx-fg)">
                                       {ext.name}
                                    </span>
                                    {ext.version && (
                                       <span className="shrink-0 whitespace-nowrap font-mono text-[11px] text-(--fnx-muted)">
                                          v{ext.version}
                                       </span>
                                    )}
                                 </div>
                                 {ext.description && (
                                    <div className="truncate text-[12px] text-(--fnx-muted)">
                                       {ext.description}
                                    </div>
                                 )}
                              </div>
                           </div>
                           <div className="flex flex-wrap items-center gap-1.5">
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
                                    {translate(zh, 'settings.extensions.popup')}
                                 </Button>
                              )}
                              {(ext.options_path || ext.options_page) && (
                                 <Button
                                    size="sm"
                                    variant="ghost"
                                    title={translate(zh, 'settings.extensions.options')}
                                    aria-label={translate(zh, 'settings.extensions.options')}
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
                                 title={translate(zh, 'settings.extensions.pin_to_toolbar')}
                                 aria-label={translate(zh, 'settings.extensions.pin_to_toolbar')}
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
                                 label={translate(zh, 'settings.extensions.remove')}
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
            <SettingCard>
               {BUILTIN_MODULES.filter(
                  (m) => !(isMobile && m.key === 'ext_mouse_gestures'),
               ).map((m) => {
                  const rawHint = zh ? m.descZh : m.descEn;
                  const hint = isMobile
                     ? rawHint.replace(/\s*[（(]Alt\+[SR][）)]/g, '')
                     : rawHint;
                  return (
                     <SettingRow
                        key={m.key}
                        label={zh ? m.nameZh : m.nameEn}
                        hint={hint}
                     >
                        <Switch
                           checked={Boolean(config[m.key])}
                           onChange={(v) => updateConfig({ [m.key]: v })}
                        />
                     </SettingRow>
                  );
               })}
            </SettingCard>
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
                        {translate(zh, 'settings.extensions.new_script')}
                     </Button>
                     <Button size="sm" onClick={handleImportUserscript}>
                        <Code2 className="h-3.5 w-3.5" />
                        {translate(zh, 'settings.extensions.import_user_js')}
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
                                 translate(zh, 'settings.extensions.imported_rules'),
                              );
                           })
                        }
                     >
                        <Upload className="h-3.5 w-3.5" />
                        {translate(zh, 'settings.extensions.import')}
                     </Button>
                     <Button
                        size="sm"
                        onClick={() => sendIpc({ type: 'EXPORT_RULES' })}
                     >
                        <Download className="h-3.5 w-3.5" />
                        {translate(zh, 'settings.extensions.export')}
                     </Button>
                     <ConfirmButton
                        label={translate(zh, 'settings.extensions.reset')}
                        onConfirm={() => sendIpc({ type: 'RESET_RULES' })}
                     />
                  </div>
               </div>

               {editingRule && (
                  <div className="space-y-3 rounded-[10px] border border-(--fnx-accent)/50 bg-(--fnx-panel)/88 p-4">
                     <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-3">
                        <label className="flex flex-col gap-1">
                           <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                              {translate(zh, 'settings.extensions.script_name')}
                           </span>
                           <Input
                              value={editingRule.name}
                              onChange={(e) =>
                                 setEditingRule({
                                    ...editingRule,
                                    name: e.target.value,
                                 })
                              }
                              placeholder={translate(zh, 'settings.extensions.script_name')}
                              className="h-8 text-[12.5px]"
                           />
                        </label>
                        <label className="flex flex-col gap-1">
                           <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                              {translate(zh, 'settings.extensions.lbl_domain')}
                           </span>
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
                        </label>
                        <label className="flex flex-col gap-1">
                           <span className="text-[11.5px] font-medium text-(--fnx-muted)">
                              {translate(zh, 'settings.extensions.lbl_run_at')}
                           </span>
                           <Select
                              value={editingRule.run_at || 'document-idle'}
                              onChange={(e) =>
                                 setEditingRule({
                                    ...editingRule,
                                    run_at: e.target.value,
                                 })
                              }
                              className="h-8 w-full text-[12px]"
                           >
                              <option value="document-start">
                                 document-start
                              </option>
                              <option value="document-end">document-end</option>
                              <option value="document-idle">document-idle</option>
                           </Select>
                        </label>
                     </div>

                     <div>
                        <div className="mb-1 flex items-center justify-between text-[11.5px] text-(--fnx-secondary)">
                           <span>{translate(zh, 'settings.extensions.injected_css')}</span>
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
                           className="w-full rounded-(--r-md) border border-(--fnx-hairline) bg-(--fnx-surface) p-2 font-mono text-[12px] text-(--fnx-fg) outline-none focus:border-(--fnx-accent)"
                        />
                     </div>

                     <div>
                        <div className="mb-1 flex items-center justify-between text-[11.5px] text-(--fnx-secondary)">
                           <span>
                              {translate(zh, 'settings.extensions.injected_javascript')}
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
                              {translate(zh, 'settings.extensions.insert_gm_template')}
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
                           className="w-full rounded-(--r-md) border border-(--fnx-hairline) bg-(--fnx-surface) p-2 font-mono text-[12px] text-(--fnx-fg) outline-none focus:border-(--fnx-accent)"
                        />
                     </div>

                     <div className="flex justify-end gap-2">
                        <Button
                           size="sm"
                           variant="ghost"
                           onClick={() => setEditingRule(null)}
                        >
                           {translate(zh, 'settings.extensions.cancel')}
                        </Button>
                        <Button
                           size="sm"
                           variant="primary"
                           onClick={saveRuleDraft}
                        >
                           {translate(zh, 'settings.extensions.save_script')}
                        </Button>
                     </div>
                  </div>
               )}

               <div className="divide-y divide-(--fnx-hairline) rounded-[10px] border border-(--fnx-hairline) bg-(--fnx-panel)/88 px-4">
                  {siteRules.length === 0 ? (
                     <div className="py-8 text-center text-[13px] text-(--fnx-muted)">
                        {translate(zh, 'settings.extensions.no_custom_userscripts_or_site_rules_yet')}
                     </div>
                  ) : (
                     siteRules.map((rule) => (
                        <div
                           key={rule.id}
                           className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                        >
                           <div className="min-w-[180px] flex-1">
                              <div className="flex items-center gap-2">
                                 <span className="truncate text-[13px] font-medium text-(--fnx-fg)">
                                    {rule.name || rule.id}
                                 </span>
                                 <span className="max-w-[200px] shrink-0 truncate rounded bg-(--fnx-surface) px-1.5 py-0.5 font-mono text-[11px] text-(--fnx-muted)">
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
                                 {translate(zh, 'settings.extensions.edit')}
                              </Button>
                              <Button
                                 size="sm"
                                 variant="ghost"
                                 title={translate(zh, 'settings.extensions.delete')}
                                 aria-label={translate(zh, 'settings.extensions.delete')}
                                 onClick={() => {
                                    saveRules(
                                       siteRules.filter(
                                          (r) => r.id !== rule.id,
                                       ),
                                    );
                                    showToast(
                                       translate(zh, 'settings.extensions.deleted_script'),
                                    );
                                 }}
                              >
                                 <Trash2 className="h-3.5 w-3.5 text-(--fnx-muted) hover:text-(--fnx-danger)" />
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
