import React, { useEffect, useState } from 'react';
import { FolderOpen, Plus, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import {
   Button,
   Input,
   Select,
   SettingRow,
   Switch,
} from '@/components/Primitives';
import { sendIpc } from '@/lib/ipc';
import {
   DisclosureSection,
   GroupLabel,
   SectionHeader,
   SegmentedControl,
   SettingCard,
   useSettings,
} from '../SettingsContext';

const DEFAULT_GESTURES: Record<string, string> = {
   L: 'go_back',
   R: 'go_forward',
   U: 'scroll_top',
   D: 'scroll_bottom',
   DR: 'close_tab',
   DL: 'reopen_closed_tab',
   UD: 'reload',
   UR: 'next_tab',
   UL: 'prev_tab',
};

const GESTURE_ACTIONS = [
   { v: 'go_back', zh: '后退', en: 'Go Back' },
   { v: 'go_forward', zh: '前进', en: 'Go Forward' },
   { v: 'reload', zh: '刷新页面', en: 'Reload' },
   { v: 'new_tab', zh: '新建标签页', en: 'New Tab' },
   { v: 'close_tab', zh: '关闭当前标签', en: 'Close Tab' },
   { v: 'reopen_closed_tab', zh: '恢复关闭的标签', en: 'Reopen Closed Tab' },
   { v: 'scroll_top', zh: '回到顶部', en: 'Scroll to Top' },
   { v: 'scroll_bottom', zh: '滚到底部', en: 'Scroll to Bottom' },
   { v: 'next_tab', zh: '下一标签', en: 'Next Tab' },
   { v: 'prev_tab', zh: '上一标签', en: 'Prev Tab' },
   { v: 'none', zh: '禁用', en: 'Disabled' },
];

export const GeneralSection: React.FC = () => {
   const {
      payload,
      config,
      zh,
      isMobile,
      updateStatus,
      setUpdateStatus,
      showToast,
      updateConfig,
   } = useSettings();

   const [newProfileName, setNewProfileName] = useState('');
   const [newWsName, setNewWsName] = useState('');
   const [selActLabel, setSelActLabel] = useState('');
   const [selActUrl, setSelActUrl] = useState('');
   const [wpLabel, setWpLabel] = useState('');
   const [wpUrl, setWpUrl] = useState('');
   const [chainName, setChainName] = useState('');
   const [chainSteps, setChainSteps] = useState('');

   const [homepageDraft, setHomepageDraft] = useState(
      config.homepage || 'fynexo://newtab',
   );
   const [startupUrlsDraft, setStartupUrlsDraft] = useState(
      (config.startup_urls ?? []).join('\n'),
   );
   const [customUaDraft, setCustomUaDraft] = useState(
      config.custom_user_agent || '',
   );
   const [customFontDraft, setCustomFontDraft] = useState(
      config.page_font_family || '',
   );
   const [downloadsDirDraft, setDownloadsDirDraft] = useState(
      config.downloads_dir || '',
   );

   useEffect(() => {
      setHomepageDraft(config.homepage || 'fynexo://newtab');
   }, [config.homepage]);
   useEffect(() => {
      setStartupUrlsDraft((config.startup_urls ?? []).join('\n'));
   }, [config.startup_urls]);
   useEffect(() => {
      setCustomUaDraft(config.custom_user_agent || '');
   }, [config.custom_user_agent]);
   useEffect(() => {
      setCustomFontDraft(config.page_font_family || '');
   }, [config.page_font_family]);
   useEffect(() => {
      setDownloadsDirDraft(config.downloads_dir || '');
   }, [config.downloads_dir]);

   const zoomPct = Math.round((Number(config.default_zoom) || 1) * 100);
   const uaMode = (config.user_agent_mode || 'default') as
      | 'default'
      | 'desktop'
      | 'mobile'
      | 'custom';
   const startupMode = (config.startup_mode || 'restore') as
      | 'restore'
      | 'newtab'
      | 'urls';
   const profiles = payload.profiles ?? [];
   const workspaces = payload.workspaces ?? [];
   const activeProfileId = payload.active_profile_id || 'default';
   const gestures = { ...DEFAULT_GESTURES, ...(config.gesture_bindings ?? {}) };
   const selectionActions = config.selection_actions ?? [];
   const webPanels = config.web_panels ?? [];
   const commandChains = config.command_chains ?? [];

   const pageFontPresets = [
      '',
      "system-ui, -apple-system, 'Segoe UI', 'Microsoft YaHei', sans-serif",
      "'Microsoft YaHei', 'PingFang SC', 'Noto Sans CJK SC', sans-serif",
      "'Noto Serif SC', 'Songti SC', Georgia, serif",
      "'JetBrains Mono', Consolas, monospace",
   ];
   const curFont = config.page_font_family || '';
   const fontSelectVal = pageFontPresets.includes(curFont)
      ? curFont
      : '__custom__';

   return (
      <div>
         <SectionHeader
            title={zh ? '浏览与标签页' : 'Browsing & Tabs'}
            desc={
               zh
                  ? '配置语言、主页、启动行为、下载、标签页交互、工作区快照与自定义快捷动作。'
                  : 'Configure language, homepage, startup behavior, downloads, tabs, workspaces, and macros.'
            }
         />

         <GroupLabel>{zh ? '启动与显示' : 'Startup & Display'}</GroupLabel>
         <SettingCard>
            <SettingRow
               label={zh ? '界面语言' : 'Interface language'}
               hint={
                  zh
                     ? '实时切换菜单、起始页、偏好设置与通知语言，无需重启。'
                     : 'Switch all menus, Start Page, and Preferences live without restarting.'
               }
            >
               <Select
                  value={config.language || 'zh'}
                  onChange={(e) => updateConfig({ language: e.target.value })}
                  className="w-40"
               >
                  <option value="zh">简体中文</option>
                  <option value="en">English</option>
               </Select>
            </SettingRow>

            <SettingRow
               label={zh ? '新标签页主页' : 'New tab homepage'}
               hint={
                  zh
                     ? '新建标签页时默认加载的地址。'
                     : 'Destination loaded when opening a fresh tab.'
               }
               alignTop
            >
               <div className="flex w-full max-w-[360px] flex-col gap-2">
                  <Input
                     value={homepageDraft}
                     onChange={(e) => setHomepageDraft(e.target.value)}
                     onBlur={() => {
                        const trimmed =
                           homepageDraft.trim() || 'fynexo://newtab';
                        if (
                           trimmed !== (config.homepage || 'fynexo://newtab')
                        ) {
                           updateConfig({ homepage: trimmed });
                        }
                     }}
                     onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                           (e.target as HTMLInputElement).blur();
                        }
                     }}
                     placeholder="fynexo://newtab"
                     className="h-8 font-mono text-[12px]"
                  />
                  <div className="flex flex-wrap gap-1.5">
                     {[
                        {
                           label: zh ? '起始页' : 'Start Page',
                           url: 'fynexo://newtab',
                        },
                        { label: 'Google', url: 'https://www.google.com' },
                        { label: 'DuckDuckGo', url: 'https://duckduckgo.com' },
                        { label: 'GitHub', url: 'https://github.com' },
                     ].map((p) => (
                        <button
                           key={p.url}
                           type="button"
                           onClick={() => updateConfig({ homepage: p.url })}
                           className="cursor-pointer rounded-full border border-(--fnx-border) bg-(--fnx-surface) px-2.5 py-0.5 text-[11.5px] text-(--fnx-secondary) hover:border-[var(--fnx-border-hover)] hover:text-(--fnx-fg)"
                        >
                           {p.label}
                        </button>
                     ))}
                  </div>
               </div>
            </SettingRow>

            <SettingRow
               label={zh ? '启动行为与固定启动页' : 'Startup behavior'}
               hint={
                  zh
                     ? '选择启动时恢复上次会话、打开空白起始页或打开指定的一组网页。'
                     : 'Restore previous tabs, open clean Start Page, or launch fixed startup URLs.'
               }
               alignTop={startupMode === 'urls'}
            >
               <div className="flex w-full max-w-[360px] flex-col gap-2">
                  <Select
                     value={startupMode}
                     onChange={(e) =>
                        updateConfig({ startup_mode: e.target.value })
                     }
                     className="w-full"
                  >
                     <option value="restore">
                        {zh
                           ? '恢复上次打开的标签页（默认）'
                           : 'Restore previous session'}
                     </option>
                     <option value="newtab">
                        {zh ? '打开空白起始页' : 'Open clean Start Page'}
                     </option>
                     <option value="urls">
                        {zh ? '打开指定一组网址' : 'Open custom startup URLs'}
                     </option>
                  </Select>
                  {startupMode === 'urls' && (
                     <textarea
                        rows={3}
                        value={startupUrlsDraft}
                        onChange={(e) => setStartupUrlsDraft(e.target.value)}
                        onBlur={() =>
                           updateConfig({
                              startup_urls: startupUrlsDraft
                                 .split('\n')
                                 .map((s) => s.trim())
                                 .filter(Boolean),
                           })
                        }
                        placeholder={
                           'https://github.com\nhttps://mail.google.com'
                        }
                        className="w-full rounded-[var(--r-md)] border border-(--fnx-border) bg-(--fnx-surface) p-2 font-mono text-[12px] text-(--fnx-fg) outline-none focus:border-(--fnx-accent)"
                     />
                  )}
               </div>
            </SettingRow>

            <SettingRow
               label="User-Agent"
               hint={
                  zh
                     ? '日常使用推荐“跟随系统”，按需切换桌面 / 移动端或自定义 UA。'
                     : 'System (recommended) preserves native Client Hints; override only when needed.'
               }
               alignTop={uaMode === 'custom'}
            >
               <div className="flex w-full max-w-[360px] flex-col items-end gap-2">
                  <SegmentedControl
                     value={uaMode}
                     options={[
                        { value: 'default', label: zh ? '系统' : 'System' },
                        { value: 'desktop', label: zh ? '桌面' : 'Desktop' },
                        { value: 'mobile', label: zh ? '移动' : 'Mobile' },
                        { value: 'custom', label: zh ? '自定义' : 'Custom' },
                     ]}
                     onChange={(v) => updateConfig({ user_agent_mode: v })}
                  />
                  {uaMode === 'custom' && (
                     <Input
                        value={customUaDraft}
                        onChange={(e) => setCustomUaDraft(e.target.value)}
                        onBlur={() => {
                           if (
                              customUaDraft !== (config.custom_user_agent || '')
                           ) {
                              updateConfig({
                                 custom_user_agent: customUaDraft,
                              });
                           }
                        }}
                        onKeyDown={(e) => {
                           if (e.key === 'Enter')
                              (e.target as HTMLInputElement).blur();
                        }}
                        placeholder="Mozilla/5.0 ..."
                        className="h-8 w-full font-mono text-[12px]"
                     />
                  )}
               </div>
            </SettingRow>

            <SettingRow
               label={zh ? '默认页面缩放' : 'Default page zoom'}
               hint={
                  zh
                     ? '应用于所有浏览标签页的基础缩放比例。'
                     : 'Base zoom factor across browsing tabs.'
               }
            >
               <div className="flex items-center gap-1.5">
                  <Button
                     size="sm"
                     onClick={() => sendIpc({ type: 'SET_ZOOM', delta: -0.1 })}
                  >
                     −
                  </Button>
                  <Button
                     size="sm"
                     onClick={() => sendIpc({ type: 'SET_ZOOM', zoom: 1.0 })}
                     className="min-w-[58px] font-mono"
                  >
                     {zoomPct}%
                  </Button>
                  <Button
                     size="sm"
                     onClick={() => sendIpc({ type: 'SET_ZOOM', delta: 0.1 })}
                  >
                     +
                  </Button>
               </div>
            </SettingRow>

            <SettingRow
               label={zh ? '划词悬浮工具条' : 'Selection floating toolbar'}
               hint={
                  zh
                     ? '选中网页文字时自动弹出翻译 / 搜索 / 复制快捷浮条。'
                     : 'Show instant Translate / Search / Copy pill when selecting text.'
               }
            >
               <Switch
                  checked={config.selection_popup !== false}
                  onChange={(v) => updateConfig({ selection_popup: v })}
               />
            </SettingRow>

            <SettingRow
               label={
                  zh ? '网页字体与最小字号' : 'Web page font & minimum size'
               }
               hint={
                  zh
                     ? '覆盖网页正文字体或强制可读最小字号（保留代码块等宽字体）。'
                     : 'Override body font family or enforce readable minimum font size.'
               }
               alignTop={fontSelectVal === '__custom__'}
            >
               <div className="flex w-full max-w-[360px] flex-col gap-2">
                  <div className="flex gap-2">
                     <Select
                        value={fontSelectVal}
                        onChange={(e) => {
                           const v = e.target.value;
                           if (v !== '__custom__')
                              updateConfig({ page_font_family: v });
                           else
                              updateConfig({
                                 page_font_family:
                                    curFont || "'LXGW WenKai', sans-serif",
                              });
                        }}
                        className="flex-1"
                     >
                        <option value="">
                           {zh ? '跟随网页默认' : 'Site default'}
                        </option>
                        <option value={pageFontPresets[1]}>
                           {zh ? '系统无衬线 (Modern)' : 'System Sans'}
                        </option>
                        <option value={pageFontPresets[2]}>
                           {zh ? '清晰中文黑体' : 'Clean CJK Sans'}
                        </option>
                        <option value={pageFontPresets[3]}>
                           {zh ? '阅读衬线体' : 'Reading Serif'}
                        </option>
                        <option value={pageFontPresets[4]}>
                           {zh ? '等宽字体' : 'Monospace'}
                        </option>
                        <option value="__custom__">
                           {zh ? '自定义字体…' : 'Custom font...'}
                        </option>
                     </Select>
                     <Select
                        value={String(config.min_font_size || 0)}
                        onChange={(e) =>
                           updateConfig({
                              min_font_size: Number(e.target.value),
                           })
                        }
                        className="w-28"
                     >
                        <option value="0">
                           {zh ? '最小: 关' : 'Min: Off'}
                        </option>
                        {[12, 13, 14, 15, 16, 18].map((px) => (
                           <option key={px} value={String(px)}>
                              {px} px
                           </option>
                        ))}
                     </Select>
                  </div>
                  {fontSelectVal === '__custom__' && (
                     <Input
                        value={customFontDraft}
                        onChange={(e) => setCustomFontDraft(e.target.value)}
                        onBlur={() => {
                           if (
                              customFontDraft !==
                              (config.page_font_family || '')
                           ) {
                              updateConfig({
                                 page_font_family: customFontDraft,
                              });
                           }
                        }}
                        onKeyDown={(e) => {
                           if (e.key === 'Enter')
                              (e.target as HTMLInputElement).blur();
                        }}
                        placeholder="'LXGW WenKai', sans-serif"
                        className="h-8 font-mono text-[12px]"
                     />
                  )}
               </div>
            </SettingRow>

            {!isMobile && (
               <SettingRow
                  label={zh ? '窗口架构模式' : 'Window architecture'}
                  hint={
                     zh
                        ? '多窗口（默认）支持独立窗口与独立无痕窗口；单窗口将所有标签集中在一个窗口内。'
                        : 'Multi-window supports independent & InPrivate windows; Single-window keeps everything in one window.'
                  }
               >
                  <SegmentedControl
                     value={
                        (config.window_mode || 'multi') as 'multi' | 'single'
                     }
                     options={[
                        {
                           value: 'multi',
                           label: zh ? '多窗口' : 'Multi-Window',
                        },
                        {
                           value: 'single',
                           label: zh ? '单窗口' : 'Single-Window',
                        },
                     ]}
                     onChange={(v) => updateConfig({ window_mode: v })}
                  />
               </SettingRow>
            )}
         </SettingCard>

         <GroupLabel>
            {zh ? '下载、翻译与系统' : 'Downloads, Translation & System'}
         </GroupLabel>
         <SettingCard>
            {!isMobile && (
               <>
                  <SettingRow
                     label={zh ? '下载保存目录' : 'Downloads folder'}
                     hint={
                        zh
                           ? '留空则默认保存到系统“下载”文件夹。'
                           : 'Leave blank for default system Downloads folder.'
                     }
                  >
                     <div className="flex w-full max-w-[420px] items-center gap-1.5">
                        <Input
                           value={downloadsDirDraft}
                           onChange={(e) =>
                              setDownloadsDirDraft(e.target.value)
                           }
                           onBlur={() => {
                              if (
                                 downloadsDirDraft !==
                                 (config.downloads_dir || '')
                              ) {
                                 updateConfig({
                                    downloads_dir: downloadsDirDraft,
                                 });
                              }
                           }}
                           onKeyDown={(e) => {
                              if (e.key === 'Enter')
                                 (e.target as HTMLInputElement).blur();
                           }}
                           placeholder={
                              zh
                                 ? '系统默认下载目录'
                                 : 'Default system Downloads folder'
                           }
                           className="h-8 flex-1 font-mono text-[12px]"
                        />
                        <Button
                           size="sm"
                           onClick={() =>
                              sendIpc({ type: 'BROWSE_DOWNLOADS_DIR' })
                           }
                        >
                           <FolderOpen className="h-3.5 w-3.5" />
                           {zh ? '浏览' : 'Browse'}
                        </Button>
                        <Button
                           size="sm"
                           onClick={() =>
                              updateConfig(
                                 { downloads_dir: '' },
                                 zh
                                    ? '已恢复默认下载目录'
                                    : 'Reset downloads folder',
                              )
                           }
                        >
                           {zh ? '默认' : 'Default'}
                        </Button>
                     </div>
                  </SettingRow>

                  <SettingRow
                     label={
                        zh
                           ? '每次下载前询问保存位置'
                           : 'Ask where to save each file'
                     }
                     hint={
                        zh
                           ? '开始下载前弹出系统“另存为”对话框。'
                           : 'Show system Save As dialog before starting downloads.'
                     }
                  >
                     <Switch
                        checked={Boolean(config.ask_download_location)}
                        onChange={(v) =>
                           updateConfig({ ask_download_location: v })
                        }
                     />
                  </SettingRow>

                  <SettingRow
                     label={
                        zh
                           ? '多线程分片下载加速'
                           : 'Multi-threaded download accelerator'
                     }
                     hint={
                        zh
                           ? '对 2MB 以上 HTTP(S) 文件启用分段并发拉取（IDM 风格）。'
                           : 'Splits 2MB+ HTTP(S) files into parallel Range segments.'
                     }
                  >
                     <div className="flex items-center gap-2">
                        <Select
                           value={String(config.download_threads || 8)}
                           onChange={(e) =>
                              updateConfig({
                                 download_threads: Number(e.target.value),
                              })
                           }
                           className="w-28"
                        >
                           {[4, 8, 12, 16].map((n) => (
                              <option key={n} value={String(n)}>
                                 {n} {zh ? '线程' : 'threads'}
                              </option>
                           ))}
                        </Select>
                        <Switch
                           checked={config.parallel_downloads !== false}
                           onChange={(v) =>
                              updateConfig({ parallel_downloads: v })
                           }
                        />
                     </div>
                  </SettingRow>
               </>
            )}

            <SettingRow
               label={zh ? '网页一键翻译服务' : 'Page translation service'}
               hint={
                  zh
                     ? '浏览器菜单中“翻译此页”使用的翻译引擎。'
                     : 'Provider used by Translate Page in the browser menu.'
               }
            >
               <Select
                  value={config.translate_provider || 'google'}
                  onChange={(e) =>
                     updateConfig({ translate_provider: e.target.value })
                  }
                  className="w-44"
               >
                  <option value="google">Google Translate</option>
                  <option value="bing">Bing Translator</option>
                  <option value="youdao">
                     {zh ? '有道翻译' : 'Youdao Translate'}
                  </option>
               </Select>
            </SettingRow>

            {!isMobile && (
               <SettingRow
                  label={
                     zh ? '默认浏览器与版本更新' : 'Default browser & updates'
                  }
                  hint={
                     updateStatus?.message ||
                     (updateStatus?.status === 'error'
                        ? zh
                           ? `检查更新失败：${updateStatus.error || '网络错误'}`
                           : `Update check failed: ${updateStatus.error || 'network error'}`
                        : updateStatus?.status === 'no_release'
                          ? zh
                             ? `当前版本 v${updateStatus.current_version || payload.app_version || '0.1.0'}（暂未发布正式 Release）`
                             : `Current v${updateStatus.current_version || payload.app_version || '0.1.0'} (no published release yet)`
                          : updateStatus?.status === 'manual'
                            ? zh
                               ? '请前往 Releases 页面手动检查新版本。'
                               : 'Visit the Releases page to check for updates.'
                            : updateStatus?.status === 'up_to_date'
                              ? zh
                                 ? `当前已是最新版本 v${updateStatus.current_version || payload.app_version || '0.1.0'}`
                                 : `Up to date (v${updateStatus.current_version || payload.app_version || '0.1.0'})`
                              : updateStatus?.status === 'update_available'
                                ? zh
                                   ? `发现新版本 v${updateStatus.latest_version}`
                                   : `New version available: v${updateStatus.latest_version}`
                                : zh
                                  ? '将 Fynexo 注册到 Windows 默认应用（用户级，无需管理员权限）。'
                                  : 'Register Fynexo in Windows Default Apps (per-user, no admin required).')
                  }
               >
                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                     <span className="rounded bg-(--fnx-surface) px-2 py-1 font-mono text-[11.5px] text-(--fnx-secondary)">
                        v{payload.app_version || '0.1.0'}
                     </span>
                     <Button
                        size="sm"
                        disabled={Boolean(updateStatus?.checking)}
                        onClick={() => {
                           setUpdateStatus({
                              checking: true,
                              message: zh
                                 ? '正在检查更新…'
                                 : 'Checking for updates...',
                           });
                           sendIpc({ type: 'CHECK_APP_UPDATE' });
                        }}
                     >
                        <RefreshCw
                           className={`h-3.5 w-3.5 ${updateStatus?.checking ? 'animate-spin' : ''}`}
                        />
                        {zh ? '检查更新' : 'Check updates'}
                     </Button>
                     {updateStatus?.release_url &&
                        (updateStatus.status === 'update_available' ||
                           updateStatus.status === 'manual') && (
                           <Button
                              size="sm"
                              variant="primary"
                              onClick={() =>
                                 sendIpc({
                                    type: 'NEW_TAB',
                                    url: updateStatus.release_url,
                                 })
                              }
                           >
                              {zh ? '下载新版' : 'Download'}
                           </Button>
                        )}
                     <Button
                        size="sm"
                        onClick={() => {
                           sendIpc({
                              type: 'PATCH_HUD_PREFS',
                              onboarding_completed: false,
                           });
                           sendIpc({
                              type: 'NAVIGATE',
                              url: 'fynexo://newtab',
                           });
                        }}
                     >
                        <Sparkles className="h-3.5 w-3.5" />
                        {zh ? '欢迎向导' : 'Welcome guide'}
                     </Button>
                     <Button
                        size="sm"
                        onClick={() =>
                           sendIpc({ type: 'REGISTER_DEFAULT_BROWSER' })
                        }
                     >
                        {zh ? '设为默认浏览器' : 'Set Default'}
                     </Button>
                  </div>
               </SettingRow>
            )}
         </SettingCard>

         {/* Tabs & Address bar */}
         <GroupLabel>
            {zh ? '标签页与地址栏行为' : 'Tab & Address Bar Behavior'}
         </GroupLabel>
         <SettingCard>
            {!isMobile && (
               <>
                  <SettingRow
                     label={
                        zh
                           ? '标签打开位置、关闭焦点与双击动作'
                           : 'Tab position, close focus & double-click'
                     }
                     hint={
                        zh
                           ? '精细调整标签页新建、关闭切回与双击操作。'
                           : 'Fine-tune new tab placement, close focus, and double-click.'
                     }
                     alignTop
                  >
                     <div className="flex flex-wrap justify-end gap-2">
                        <Select
                           value={config.new_tab_position || 'end'}
                           onChange={(e) =>
                              updateConfig({ new_tab_position: e.target.value })
                           }
                           className="w-36"
                        >
                           <option value="end">
                              {zh ? '新标签：末尾' : 'New tab: End'}
                           </option>
                           <option value="after_active">
                              {zh
                                 ? '新标签：当前右侧'
                                 : 'New tab: After active'}
                           </option>
                        </Select>
                        <Select
                           value={config.close_tab_focus || 'right'}
                           onChange={(e) =>
                              updateConfig({ close_tab_focus: e.target.value })
                           }
                           className="w-36"
                        >
                           <option value="right">
                              {zh ? '关闭聚焦：右侧' : 'Close focus: Right'}
                           </option>
                           <option value="left">
                              {zh ? '关闭聚焦：左侧' : 'Close focus: Left'}
                           </option>
                           <option value="mru">
                              {zh ? '关闭聚焦：最近使用' : 'Close focus: MRU'}
                           </option>
                        </Select>
                        <Select
                           value={config.tab_dblclick_action || 'none'}
                           onChange={(e) =>
                              updateConfig({
                                 tab_dblclick_action: e.target.value,
                              })
                           }
                           className="w-36"
                        >
                           <option value="none">
                              {zh ? '双击：无动作' : 'Dbl-click: Off'}
                           </option>
                           <option value="close">
                              {zh ? '双击：关闭标签' : 'Dbl-click: Close'}
                           </option>
                           <option value="reload">
                              {zh ? '双击：刷新' : 'Dbl-click: Reload'}
                           </option>
                           <option value="duplicate">
                              {zh ? '双击：复制标签' : 'Dbl-click: Duplicate'}
                           </option>
                           <option value="pin">
                              {zh ? '双击：固定标签' : 'Dbl-click: Pin'}
                           </option>
                           <option value="mute">
                              {zh ? '双击：静音' : 'Dbl-click: Mute'}
                           </option>
                        </Select>
                     </div>
                  </SettingRow>

                  <SettingRow
                     label={
                        zh
                           ? '滚轮切换标签 / 悬停预览卡片'
                           : 'Wheel tab switch & hover preview'
                     }
                     hint={
                        zh
                           ? '在标签栏滚动鼠标滚轮快速切换，或悬停查看标题与域名预览。'
                           : 'Switch tabs via mouse wheel and show hover preview cards.'
                     }
                  >
                     <div className="flex items-center gap-4 text-[12px] text-(--fnx-secondary)">
                        <label className="inline-flex items-center gap-1.5">
                           <span>{zh ? '滚轮切标签' : 'Wheel'}</span>
                           <Switch
                              checked={Boolean(config.wheel_switch_tabs)}
                              onChange={(v) =>
                                 updateConfig({ wheel_switch_tabs: v })
                              }
                           />
                        </label>
                        <label className="inline-flex items-center gap-1.5">
                           <span>{zh ? '悬停预览' : 'Hover'}</span>
                           <Switch
                              checked={config.tab_hover_preview !== false}
                              onChange={(v) =>
                                 updateConfig({ tab_hover_preview: v })
                              }
                           />
                        </label>
                     </div>
                  </SettingRow>
               </>
            )}

            <SettingRow
               label={
                  zh
                     ? '地址栏显示与搜索建议'
                     : 'Address bar display & live suggestions'
               }
               hint={
                  zh
                     ? '控制完整 URL 显示、实时搜索联想、HTTPS 锁图标与快捷键提示。'
                     : 'Toggle full URLs, live suggestions, HTTPS lock icon, and hints.'
               }
               alignTop
            >
               <div className="flex flex-wrap justify-end gap-x-4 gap-y-2 text-[12px] text-(--fnx-secondary)">
                  <label className="inline-flex items-center gap-1.5">
                     <span>{zh ? '完整 URL' : 'Full URL'}</span>
                     <Switch
                        checked={Boolean(config.show_full_url)}
                        onChange={(v) => updateConfig({ show_full_url: v })}
                     />
                  </label>
                  <label className="inline-flex items-center gap-1.5">
                     <span>{zh ? '搜索联想' : 'Suggestions'}</span>
                     <Switch
                        checked={config.search_suggestions_enabled !== false}
                        onChange={(v) =>
                           updateConfig({ search_suggestions_enabled: v })
                        }
                     />
                  </label>
                  <label className="inline-flex items-center gap-1.5">
                     <span>{zh ? '安全锁' : 'Lock'}</span>
                     <Switch
                        checked={config.show_addr_lock !== false}
                        onChange={(v) => updateConfig({ show_addr_lock: v })}
                     />
                  </label>
                  <label className="inline-flex items-center gap-1.5">
                     <span>{zh ? '快捷键提示' : 'Hint'}</span>
                     <Switch
                        checked={config.show_addr_hint !== false}
                        onChange={(v) => updateConfig({ show_addr_hint: v })}
                     />
                  </label>
               </div>
            </SettingRow>

            {!isMobile && (
               <>
                  <SettingRow
                     label={
                        zh
                           ? '关闭多标签窗口前确认'
                           : 'Confirm before closing window'
                     }
                     hint={
                        zh
                           ? '当窗口打开多个标签页时，关闭前弹出二次确认防止误关。'
                           : 'Ask for confirmation when closing a window with multiple tabs.'
                     }
                  >
                     <Switch
                        checked={config.confirm_window_close !== false}
                        onChange={(v) =>
                           updateConfig({ confirm_window_close: v })
                        }
                     />
                  </SettingRow>

                  <SettingRow
                     label={
                        zh
                           ? '开发者工具 (F12) 与页面求值'
                           : 'Developer Tools (F12) & JS Eval'
                     }
                     hint={
                        zh
                           ? '选择 F12 打开方式，以及是否允许内置控制台执行页面脚本。'
                           : 'Choose DevTools mode and Console JS Eval access.'
                     }
                  >
                     <div className="flex items-center gap-2">
                        <Select
                           value={
                              config.devtools_mode === 'native'
                                 ? 'window'
                                 : config.devtools_mode || 'docked'
                           }
                           onChange={(e) =>
                              updateConfig({ devtools_mode: e.target.value })
                           }
                           className="w-36"
                        >
                           <option value="docked">
                              {zh ? '内置抽屉' : 'Docked'}
                           </option>
                           <option value="window">
                              {zh ? '独立窗口' : 'Native Window'}
                           </option>
                        </Select>
                        <Switch
                           checked={Boolean(config.allow_page_eval)}
                           onChange={(v) =>
                              updateConfig({ allow_page_eval: v })
                           }
                           aria-label="Allow Console JS Eval"
                        />
                     </div>
                  </SettingRow>
               </>
            )}
         </SettingCard>

         {/* Profiles & Workspaces (Collapsible) */}
         {!isMobile && (
            <DisclosureSection
               title={
                  zh
                     ? '多用户配置文件与工作区快照'
                     : 'Profiles & Workspace Snapshots'
               }
               desc={
                  zh
                     ? '隔离工作与个人数据，或将当前打开的一组标签页存为快照随时恢复。'
                     : 'Isolate work/personal profiles or save & restore named tab workspace snapshots.'
               }
               badge={`${profiles.length} / ${workspaces.length}`}
            >
               <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                  {/* Profiles */}
                  <div className="rounded-(--r-lg) border border-(--fnx-border) bg-(--fnx-panel) p-3.5">
                     <div className="mb-2.5 text-[13px] font-medium text-(--fnx-fg)">
                        {zh ? '浏览器配置文件' : 'Browser Profiles'}
                     </div>
                     <div className="space-y-1.5">
                        {profiles.map((p) => (
                           <div
                              key={p.id}
                              className="flex items-center justify-between gap-2 rounded-[var(--r-md)] border border-(--fnx-border) bg-(--fnx-surface) px-2.5 py-1.5"
                           >
                              <div className="flex items-center gap-2">
                                 <span
                                    className="h-2.5 w-2.5 rounded-full"
                                    style={{
                                       background:
                                          p.avatar_color || 'var(--fnx-accent)',
                                    }}
                                 />
                                 <span className="text-[12.5px] font-medium text-(--fnx-fg)">
                                    {p.name}
                                 </span>
                                 {p.id === activeProfileId && (
                                    <span className="rounded bg-[var(--fnx-accent-bg)] px-1.5 py-0.5 text-[10px] text-(--fnx-accent)">
                                       {zh ? '当前' : 'Active'}
                                    </span>
                                 )}
                              </div>
                              <div className="flex items-center gap-1">
                                 <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() =>
                                       sendIpc({
                                          type: 'LAUNCH_PROFILE',
                                          id: p.id,
                                       })
                                    }
                                 >
                                    {zh ? '启动' : 'Launch'}
                                 </Button>
                                 {p.id !== 'default' &&
                                    p.id !== activeProfileId && (
                                       <Button
                                          size="sm"
                                          variant="ghost"
                                          onClick={() =>
                                             sendIpc({
                                                type: 'DELETE_PROFILE',
                                                id: p.id,
                                             })
                                          }
                                       >
                                          <Trash2 className="h-3.5 w-3.5 text-(--fnx-muted) hover:text-[#f87171]" />
                                       </Button>
                                    )}
                              </div>
                           </div>
                        ))}
                     </div>
                     <div className="mt-2.5 flex gap-2">
                        <Input
                           value={newProfileName}
                           onChange={(e) => setNewProfileName(e.target.value)}
                           placeholder={
                              zh ? '新配置名（如 工作）' : 'New profile name'
                           }
                           className="h-8 flex-1 text-[12px]"
                        />
                        <Button
                           size="sm"
                           disabled={!newProfileName.trim()}
                           onClick={() => {
                              sendIpc({
                                 type: 'CREATE_PROFILE',
                                 name: newProfileName.trim(),
                              });
                              setNewProfileName('');
                           }}
                        >
                           <Plus className="h-3.5 w-3.5" />
                           {zh ? '新建' : 'New'}
                        </Button>
                     </div>
                  </div>

                  {/* Workspaces */}
                  <div className="rounded-(--r-lg) border border-(--fnx-border) bg-(--fnx-panel) p-3.5">
                     <div className="mb-2.5 text-[13px] font-medium text-(--fnx-fg)">
                        {zh ? '工作区标签快照' : 'Workspace Snapshots'}
                     </div>
                     <div className="space-y-1.5">
                        {workspaces.length === 0 ? (
                           <div className="text-[12px] text-(--fnx-muted)">
                              {zh
                                 ? '暂无已保存的工作区，可将当前打开的所有标签页一键存档。'
                                 : 'No saved workspaces yet.'}
                           </div>
                        ) : (
                           workspaces.map((w) => (
                              <div
                                 key={w.name}
                                 className="flex items-center justify-between gap-2 rounded-[var(--r-md)] border border-(--fnx-border) bg-(--fnx-surface) px-2.5 py-1.5"
                              >
                                 <span className="truncate text-[12.5px] font-medium text-(--fnx-fg)">
                                    {w.name}
                                 </span>
                                 <div className="flex items-center gap-1">
                                    <Button
                                       size="sm"
                                       variant="ghost"
                                       onClick={() =>
                                          sendIpc({
                                             type: 'LOAD_WORKSPACE',
                                             name: w.name,
                                          })
                                       }
                                    >
                                       {zh ? '恢复' : 'Restore'}
                                    </Button>
                                    <Button
                                       size="sm"
                                       variant="ghost"
                                       onClick={() =>
                                          sendIpc({
                                             type: 'DELETE_WORKSPACE',
                                             name: w.name,
                                          })
                                       }
                                    >
                                       <Trash2 className="h-3.5 w-3.5 text-(--fnx-muted) hover:text-[#f87171]" />
                                    </Button>
                                 </div>
                              </div>
                           ))
                        )}
                     </div>
                     <div className="mt-2.5 flex gap-2">
                        <Input
                           value={newWsName}
                           onChange={(e) => setNewWsName(e.target.value)}
                           placeholder={
                              zh
                                 ? '工作区名称（如 前端开发）'
                                 : 'Workspace name'
                           }
                           className="h-8 flex-1 text-[12px]"
                        />
                        <Button
                           size="sm"
                           disabled={!newWsName.trim()}
                           onClick={() => {
                              sendIpc({
                                 type: 'SAVE_WORKSPACE',
                                 name: newWsName.trim(),
                              });
                              setNewWsName('');
                              showToast(
                                 zh
                                    ? '已保存当前工作区快照'
                                    : 'Saved workspace snapshot',
                              );
                           }}
                        >
                           {zh ? '保存当前标签' : 'Save tabs'}
                        </Button>
                     </div>
                  </div>
               </div>
            </DisclosureSection>
         )}

         {/* Power customization (Collapsible) */}
         <DisclosureSection
            title={
               zh
                  ? '高级自定义（手势 · 划词 · 侧边网页 · 命令链）'
                  : 'Power Customization (Gestures, Selection Actions, Web Panels & Chains)'
            }
            desc={
               zh
                  ? '配置右键鼠标手势、划词快捷按钮、固定侧边网页和一键宏命令链。'
                  : 'Configure right-click mouse gestures, selection actions, pinned web panels, and command chains.'
            }
            badge={
               selectionActions.length +
                  webPanels.length +
                  commandChains.length >
               0
                  ? String(
                       selectionActions.length +
                          webPanels.length +
                          commandChains.length,
                    )
                  : undefined
            }
         >
            <div className="space-y-3">
               {/* Mouse Gestures */}
               {!isMobile && (
                  <div className="rounded-(--r-lg) border border-(--fnx-border) bg-(--fnx-panel) p-3.5">
                     <div className="mb-2.5 flex items-center justify-between">
                        <div className="text-[13px] font-medium text-(--fnx-fg)">
                           {zh
                              ? '右键鼠标手势映射'
                              : 'Right-click Mouse Gestures'}
                        </div>
                        <Button
                           size="sm"
                           onClick={() =>
                              updateConfig(
                                 { gesture_bindings: {} },
                                 zh ? '已恢复默认手势' : 'Reset gestures',
                              )
                           }
                        >
                           {zh ? '重置默认' : 'Reset'}
                        </Button>
                     </div>
                     <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {Object.keys(DEFAULT_GESTURES).map((seq) => (
                           <div
                              key={seq}
                              className="flex items-center justify-between gap-2 rounded-[var(--r-md)] border border-(--fnx-border) bg-(--fnx-surface) px-2.5 py-1.5"
                           >
                              <kbd className="font-mono text-[12px] font-semibold text-(--fnx-accent)">
                                 {seq}
                              </kbd>
                              <Select
                                 value={gestures[seq] || 'none'}
                                 onChange={(e) =>
                                    updateConfig({
                                       gesture_bindings: {
                                          ...gestures,
                                          [seq]: e.target.value,
                                       },
                                    })
                                 }
                                 className="h-7 w-32 text-[11.5px]"
                              >
                                 {GESTURE_ACTIONS.map((a) => (
                                    <option key={a.v} value={a.v}>
                                       {zh ? a.zh : a.en}
                                    </option>
                                 ))}
                              </Select>
                           </div>
                        ))}
                     </div>
                  </div>
               )}

               {/* Custom Selection Actions */}
               <div className="rounded-(--r-lg) border border-(--fnx-border) bg-(--fnx-panel) p-3.5">
                  <div className="mb-2 text-[13px] font-medium text-(--fnx-fg)">
                     {zh
                        ? '自定义划词快捷按钮 ({selection})'
                        : 'Custom Selection Toolbar Actions ({selection})'}
                  </div>
                  <div className="space-y-1.5">
                     {selectionActions.map((act) => (
                        <div
                           key={act.id}
                           className="flex items-center justify-between gap-2 rounded-[var(--r-md)] border border-(--fnx-border) bg-(--fnx-surface) px-2.5 py-1.5 text-[12px]"
                        >
                           <span className="font-medium text-(--fnx-fg)">
                              {act.label}
                           </span>
                           <span className="flex-1 truncate font-mono text-[11px] text-(--fnx-muted)">
                              {act.url_template}
                           </span>
                           <button
                              type="button"
                              onClick={() =>
                                 updateConfig({
                                    selection_actions: selectionActions.filter(
                                       (x) => x.id !== act.id,
                                    ),
                                 })
                              }
                              className="cursor-pointer text-(--fnx-muted) hover:text-[#f87171]"
                           >
                              ×
                           </button>
                        </div>
                     ))}
                  </div>
                  <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-[140px_1fr_auto]">
                     <Input
                        value={selActLabel}
                        onChange={(e) => setSelActLabel(e.target.value)}
                        placeholder={
                           zh ? '按钮名（如 DeepL）' : 'Label (e.g. DeepL)'
                        }
                        className="h-8 text-[12px]"
                     />
                     <Input
                        value={selActUrl}
                        onChange={(e) => setSelActUrl(e.target.value)}
                        placeholder="https://www.deepl.com/translator#auto/zh/{selection}"
                        className="h-8 font-mono text-[12px]"
                     />
                     <Button
                        size="sm"
                        disabled={!selActLabel.trim() || !selActUrl.trim()}
                        onClick={() => {
                           updateConfig({
                              selection_actions: [
                                 ...selectionActions,
                                 {
                                    id: `sa_${Date.now().toString(36)}`,
                                    label: selActLabel.trim(),
                                    url_template: selActUrl.trim(),
                                 },
                              ],
                           });
                           setSelActLabel('');
                           setSelActUrl('');
                        }}
                     >
                        {zh ? '+ 添加' : '+ Add'}
                     </Button>
                  </div>
               </div>

               {/* Side Panel Web Panels */}
               <div className="rounded-(--r-lg) border border-(--fnx-border) bg-(--fnx-panel) p-3.5">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                     <div className="text-[13px] font-medium text-(--fnx-fg)">
                        {zh
                           ? '侧边栏固定网页面板与停靠方向'
                           : 'Side Panel Custom Web Panels & Dock Side'}
                     </div>
                     <SegmentedControl
                        value={
                           (config.side_panel_side || 'right') as
                              | 'left'
                              | 'right'
                        }
                        options={[
                           { value: 'left', label: zh ? '左侧' : 'Left' },
                           { value: 'right', label: zh ? '右侧' : 'Right' },
                        ]}
                        onChange={(v) => updateConfig({ side_panel_side: v })}
                     />
                  </div>
                  <div className="space-y-1.5">
                     {webPanels.map((wp) => (
                        <div
                           key={wp.id}
                           className="flex items-center justify-between gap-2 rounded-[var(--r-md)] border border-(--fnx-border) bg-(--fnx-surface) px-2.5 py-1.5 text-[12px]"
                        >
                           <span className="font-medium text-(--fnx-fg)">
                              {wp.label}
                           </span>
                           <span className="flex-1 truncate font-mono text-[11px] text-(--fnx-muted)">
                              {wp.url}
                           </span>
                           <button
                              type="button"
                              onClick={() =>
                                 updateConfig({
                                    web_panels: webPanels.filter(
                                       (x) => x.id !== wp.id,
                                    ),
                                 })
                              }
                              className="cursor-pointer text-(--fnx-muted) hover:text-[#f87171]"
                           >
                              ×
                           </button>
                        </div>
                     ))}
                  </div>
                  <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-[140px_1fr_auto]">
                     <Input
                        value={wpLabel}
                        onChange={(e) => setWpLabel(e.target.value)}
                        placeholder={
                           zh ? '名称（如 AI 助手）' : 'Name (e.g. Notes)'
                        }
                        className="h-8 text-[12px]"
                     />
                     <Input
                        value={wpUrl}
                        onChange={(e) => setWpUrl(e.target.value)}
                        placeholder="https://chatgpt.com"
                        className="h-8 font-mono text-[12px]"
                     />
                     <Button
                        size="sm"
                        disabled={!wpLabel.trim() || !wpUrl.trim()}
                        onClick={() => {
                           updateConfig({
                              web_panels: [
                                 ...webPanels,
                                 {
                                    id: `wp_${Date.now().toString(36)}`,
                                    label: wpLabel.trim(),
                                    url: wpUrl.trim(),
                                 },
                              ],
                           });
                           setWpLabel('');
                           setWpUrl('');
                        }}
                     >
                        {zh ? '+ 固定面板' : '+ Pin Panel'}
                     </Button>
                  </div>
               </div>

               {/* Command Chains */}
               <div className="rounded-(--r-lg) border border-(--fnx-border) bg-(--fnx-panel) p-3.5">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                     <div className="text-[13px] font-medium text-(--fnx-fg)">
                        {zh
                           ? '一键宏命令链 (Ctrl+K 触发)'
                           : 'Command Chains (Macros in Ctrl+K)'}
                     </div>
                     <Button
                        size="sm"
                        onClick={() =>
                           updateConfig({
                              command_chains: [
                                 ...commandChains,
                                 {
                                    id: `chain_${Date.now().toString(36)}`,
                                    name: zh
                                       ? '专注阅读流'
                                       : 'Zen Reading Chain',
                                    pinned_to_topbar: true,
                                    steps: [
                                       'toggle_reader',
                                       'toggle_side_panel',
                                    ],
                                 },
                              ],
                           })
                        }
                     >
                        {zh ? '+ 示例宏命令' : '+ Zen Reading Chain'}
                     </Button>
                  </div>
                  <div className="space-y-1.5">
                     {commandChains.map((ch) => (
                        <div
                           key={ch.id}
                           className="flex items-center justify-between gap-2 rounded-[var(--r-md)] border border-(--fnx-border) bg-(--fnx-surface) px-2.5 py-1.5 text-[12px]"
                        >
                           <span className="font-medium text-(--fnx-fg)">
                              {ch.name}
                           </span>
                           <span className="flex-1 truncate font-mono text-[11px] text-(--fnx-muted)">
                              {(ch.steps ?? []).join(' → ')}
                           </span>
                           <button
                              type="button"
                              onClick={() =>
                                 updateConfig({
                                    command_chains: commandChains.filter(
                                       (x) => x.id !== ch.id,
                                    ),
                                 })
                              }
                              className="cursor-pointer text-(--fnx-muted) hover:text-[#f87171]"
                           >
                              ×
                           </button>
                        </div>
                     ))}
                  </div>
                  <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-[150px_1fr_auto]">
                     <Input
                        value={chainName}
                        onChange={(e) => setChainName(e.target.value)}
                        placeholder={zh ? '命令链名称' : 'Chain name'}
                        className="h-8 text-[12px]"
                     />
                     <Input
                        value={chainSteps}
                        onChange={(e) => setChainSteps(e.target.value)}
                        placeholder="toggle_reader, toggle_force_dark"
                        className="h-8 font-mono text-[12px]"
                     />
                     <Button
                        size="sm"
                        disabled={!chainName.trim() || !chainSteps.trim()}
                        onClick={() => {
                           const steps = chainSteps
                              .split(',')
                              .map((s) => s.trim())
                              .filter(Boolean);
                           if (!steps.length) return;
                           updateConfig({
                              command_chains: [
                                 ...commandChains,
                                 {
                                    id: `chain_${Date.now().toString(36)}`,
                                    name: chainName.trim(),
                                    steps,
                                    pinned_to_topbar: false,
                                 },
                              ],
                           });
                           setChainName('');
                           setChainSteps('');
                        }}
                     >
                        {zh ? '+ 保存命令链' : '+ Save Chain'}
                     </Button>
                  </div>
               </div>
            </div>
         </DisclosureSection>
      </div>
   );
};
