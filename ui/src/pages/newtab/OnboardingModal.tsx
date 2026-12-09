import React, { useEffect, useState } from 'react';
import { Button, Switch } from '@/components/Primitives';
import { sendIpc } from '@/lib/ipc';
import type { AppConfig } from '@/lib/types';

interface DetectedBrowser {
  id: string;
  browser: string;
  display_name?: string;
  has_bookmarks?: boolean;
  bookmark_count_hint?: number;
  has_history?: boolean;
  has_search_engines?: boolean;
}

interface OnboardingModalProps {
  config: AppConfig;
  zh: boolean;
  onPatchConfig: (patch: Partial<AppConfig>) => void;
  onDone: () => void;
}

const THEME_OPTIONS = [
  { id: 'dark', zh: '深空曜石', en: 'Obsidian', swatch: 'linear-gradient(135deg,#111318,#818cf8)' },
  { id: 'light', zh: '清朗日光', en: 'Daylight', swatch: 'linear-gradient(135deg,#f8fafc,#4f46e5)' },
  { id: 'nord', zh: '北欧极光', en: 'Nord', swatch: 'linear-gradient(135deg,#1b1f27,#88c0d0)' },
  { id: 'oled', zh: '纯粹暗黑', en: 'Carbon', swatch: 'linear-gradient(135deg,#000000,#a78bfa)' },
  { id: 'matrix', zh: '翠影矩阵', en: 'Veridian', swatch: 'linear-gradient(135deg,#07130e,#10b981)' },
];

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  config,
  zh,
  onPatchConfig,
  onDone,
}) => {
  const [step, setStep] = useState(0);
  const [browsers, setBrowsers] = useState<DetectedBrowser[]>([]);
  const [scanned, setScanned] = useState(false);
  const [importStatus, setImportStatus] = useState('');
  const [chkBm, setChkBm] = useState(true);
  const [chkHist, setChkHist] = useState(true);
  const [chkEng, setChkEng] = useState(true);

  useEffect(() => {
    window.__fynexo_on_detected_browsers__ = (list) => {
      setScanned(true);
      setBrowsers(Array.isArray(list) ? list : []);
    };
    window.__fynexo_on_browser_import_done__ = (summary) => {
      if (!summary) return;
      setImportStatus(
        zh
          ? `已完成从 ${summary.browser || ''} 导入：${summary.bookmarks_imported || 0} 条书签、${summary.history_imported || 0} 条历史、${summary.search_engines_imported || 0} 个搜索引擎`
          : `Imported from ${summary.browser || ''}: ${summary.bookmarks_imported || 0} bookmarks, ${summary.history_imported || 0} history, ${summary.search_engines_imported || 0} search engines`,
      );
    };
    sendIpc({ type: 'DETECT_BROWSER_PROFILES' });
  }, [zh]);

  const finish = () => {
    onPatchConfig({ onboarding_completed: true });
    sendIpc({ type: 'PATCH_HUD_PREFS', onboarding_completed: true });
    onDone();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
    >
      <div className="flex w-full max-w-[460px] flex-col gap-4 rounded-[var(--r-xl)] border border-[var(--nt-hairline-hover)] bg-[var(--nt-surface)] p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-[var(--t-xs)] font-medium text-[var(--nt-dim)]">
            <span className="h-2 w-2 rounded-full bg-[var(--nt-accent)]" />
            <span>{zh ? `第 ${step + 1} / 3 步` : `Step ${step + 1} of 3`}</span>
          </div>
          <Button size="sm" variant="ghost" onClick={finish}>
            {zh ? '跳过' : 'Skip'}
          </Button>
        </div>

        <div className="flex gap-1.5">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className={`h-1 flex-1 rounded-full transition-colors ${
                i <= step ? 'bg-[var(--nt-accent)]' : 'bg-[var(--nt-hairline)]'
              }`}
            />
          ))}
        </div>

        <div>
          <h2 className="text-[var(--t-xl)] font-semibold text-[var(--nt-fg)]">
            {step === 0
              ? (zh ? '欢迎使用 Fynexo' : 'Welcome to Fynexo')
              : step === 1
                ? (zh ? '隐私保护与数据迁移' : 'Privacy & Data Import')
                : (zh ? '搜索与效率快捷键' : 'Search & Power Shortcuts')}
          </h2>
          <p className="mt-1 text-[var(--t-xs)] text-[var(--nt-dim)]">
            {step === 0
              ? (zh ? '30 秒完成语言与主题偏好，所有更改立即生效。' : 'Tailor your language and theme palette — changes apply live.')
              : step === 1
                ? (zh ? '默认开启智能历史隐私过滤，也支持一键导入现有浏览器数据。' : 'Smart history privacy is built in, plus one-click browser data import.')
                : (zh ? '选择默认搜索引擎，记住这三个高频快捷键即可上手。' : 'Pick your default search engine and three high-leverage shortcuts.')}
          </p>
        </div>

        {step === 0 && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <span className="text-[var(--t-xs)] font-medium text-[var(--nt-dim)]">{zh ? '界面语言' : 'Interface Language'}</span>
              <div className="grid grid-cols-2 gap-2">
                {(['zh', 'en'] as const).map((lang) => (
                  <Button
                    key={lang}
                    active={(lang === 'zh') === zh}
                    onClick={() => {
                      onPatchConfig({ language: lang });
                      sendIpc({ type: 'PATCH_HUD_PREFS', language: lang });
                    }}
                  >
                    {lang === 'zh' ? '简体中文' : 'English'}
                  </Button>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-[var(--t-xs)] font-medium text-[var(--nt-dim)]">{zh ? '外观主题' : 'Theme Palette'}</span>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {THEME_OPTIONS.map((t) => {
                  const active = String(config.theme || 'dark') === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        onPatchConfig({ theme: t.id });
                        sendIpc({ type: 'PATCH_HUD_PREFS', theme: t.id });
                      }}
                      className={`flex flex-col items-center gap-1.5 rounded-[var(--r-md)] border p-2 text-[var(--t-2xs)] font-medium cursor-pointer transition-colors ${
                        active
                          ? 'border-[var(--nt-accent)] bg-[var(--nt-accent-soft)] text-[var(--nt-fg)]'
                          : 'border-[var(--nt-hairline)] bg-[var(--nt-bg)] text-[var(--nt-dim)] hover:border-[var(--nt-hairline-hover)]'
                      }`}
                    >
                      <span className="h-5 w-5 rounded-full border border-white/15" style={{ background: t.swatch }} />
                      <span>{zh ? t.zh : t.en}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="flex flex-col gap-3.5">
            <div className="flex items-center justify-between gap-3 rounded-[var(--r-md)] border border-[var(--nt-hairline)] bg-[var(--nt-bg)] p-3">
              <div>
                <div className="text-[var(--t-xs)] font-semibold text-[var(--nt-fg)]">
                  {zh ? '智能历史隐私过滤' : 'Smart Privacy History Filter'}
                </div>
                <div className="text-[var(--t-2xs)] text-[var(--nt-dim)]">
                  {zh ? '自动过滤敏感站点，不写入历史与会话恢复。' : 'Automatically omit sensitive sites from history and session restore.'}
                </div>
              </div>
              <Switch
                checked={config.filter_nsfw_history !== false}
                onChange={(next) => {
                  onPatchConfig({ filter_nsfw_history: next, filter_nsfw_session: next });
                  sendIpc({ type: 'PATCH_HUD_PREFS', filter_nsfw_history: next, filter_nsfw_session: next });
                }}
              />
            </div>

            <div className="flex flex-col gap-2 rounded-[var(--r-md)] border border-[var(--nt-hairline)] bg-[var(--nt-bg)] p-3">
              <div className="flex items-center justify-between">
                <span className="text-[var(--t-xs)] font-semibold text-[var(--nt-fg)]">
                  {zh ? '一键迁移浏览器数据' : 'One-Click Browser Migration'}
                </span>
                <div className="flex gap-1.5">
                  <Button
                    size="sm"
                    onClick={() => {
                      setScanned(false);
                      sendIpc({ type: 'DETECT_BROWSER_PROFILES' });
                    }}
                  >
                    {zh ? '扫描' : 'Scan'}
                  </Button>
                  {browsers.length >= 2 && (
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() =>
                        sendIpc({
                          type: 'IMPORT_BROWSER_PROFILE',
                          profile_id: '__all__',
                          bookmarks: chkBm,
                          history: chkHist,
                          search_engines: chkEng,
                        })
                      }
                    >
                      {zh ? '全部导入' : 'Import All'}
                    </Button>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-3 text-[var(--t-2xs)] text-[var(--nt-dim)]">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={chkBm} onChange={(e) => setChkBm(e.target.checked)} />
                  {zh ? '书签' : 'Bookmarks'}
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={chkHist} onChange={(e) => setChkHist(e.target.checked)} />
                  {zh ? '历史' : 'History'}
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={chkEng} onChange={(e) => setChkEng(e.target.checked)} />
                  {zh ? '搜索引擎' : 'Engines'}
                </label>
              </div>
              <div className="flex max-h-32 flex-col gap-1.5 overflow-y-auto pt-1">
                {browsers.length === 0 ? (
                  <div className="text-[var(--t-2xs)] text-[var(--nt-faint)]">
                    {scanned
                      ? (zh ? '未检测到本机浏览器配置（稍后可在设置页手动导入）' : 'No local browser profiles detected.')
                      : (zh ? '正在检测本机浏览器...' : 'Scanning installed browsers...')}
                  </div>
                ) : (
                  browsers.map((prof) => (
                    <div key={prof.id} className="flex items-center justify-between rounded-[var(--r-sm)] border border-[var(--nt-hairline)] px-2.5 py-1.5">
                      <span className="text-[var(--t-xs)] font-medium text-[var(--nt-fg)]">
                        {prof.display_name || prof.browser}
                      </span>
                      <Button
                        size="sm"
                        onClick={() =>
                          sendIpc({
                            type: 'IMPORT_BROWSER_PROFILE',
                            profile_id: prof.id,
                            bookmarks: chkBm,
                            history: chkHist,
                            search_engines: chkEng,
                          })
                        }
                      >
                        {zh ? '导入' : 'Import'}
                      </Button>
                    </div>
                  ))
                )}
              </div>
              {importStatus && <div className="text-[var(--t-2xs)] text-[var(--fnx-success)]">{importStatus}</div>}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <span className="text-[var(--t-xs)] font-medium text-[var(--nt-dim)]">{zh ? '默认搜索引擎' : 'Default Search Engine'}</span>
              <div className="grid grid-cols-2 gap-2">
                {(['google', 'bing', 'baidu', 'duckduckgo'] as const).map((id) => (
                  <Button
                    key={id}
                    active={(config.search_engine || 'google') === id}
                    onClick={() => {
                      onPatchConfig({ search_engine: id });
                      sendIpc({ type: 'PATCH_HUD_PREFS', search_engine: id });
                    }}
                  >
                    {id === 'duckduckgo' ? 'DuckDuckGo' : id.charAt(0).toUpperCase() + id.slice(1)}
                  </Button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                ['Ctrl+K', zh ? '命令面板' : 'Command Palette'],
                ['Ctrl+Shift+N', zh ? '无痕窗口' : 'InPrivate Window'],
                ['Alt+Shift+H', zh ? '老板键隐藏' : 'Boss Key'],
              ].map(([kbd, desc]) => (
                <div key={kbd} className="flex flex-col items-center gap-1 rounded-[var(--r-md)] border border-[var(--nt-hairline)] bg-[var(--nt-bg)] p-2.5 text-center">
                  <kbd className="rounded-[var(--r-xs)] border border-[var(--nt-hairline-hover)] px-1.5 py-0.5 font-mono text-[var(--t-2xs)] text-[var(--nt-fg)]">
                    {kbd}
                  </kbd>
                  <span className="text-[var(--t-2xs)] text-[var(--nt-dim)]">{desc}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between pt-2">
          <Button variant="ghost" className={step === 0 ? 'invisible' : ''} onClick={() => setStep((s) => Math.max(0, s - 1))}>
            {zh ? '上一步' : 'Back'}
          </Button>
          <Button variant="primary" onClick={() => (step < 2 ? setStep((s) => s + 1) : finish())}>
            {step < 2 ? (zh ? '继续' : 'Continue') : (zh ? '开始浏览' : 'Get Started')}
          </Button>
        </div>
      </div>
    </div>
  );
};
