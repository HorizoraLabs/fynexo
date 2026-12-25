import React, { useEffect, useState } from 'react';
import { Button, Switch } from '@/components/Primitives';
import { getPlatform, sendIpc } from '@/lib/ipc';
import type { AppConfig } from '@/lib/types';
import { translate } from '@/lib/i18n';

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
  const isMobile = getPlatform() === 'mobile';
  const [step, setStep] = useState(0);
  const [browsers, setBrowsers] = useState<DetectedBrowser[]>([]);
  const [scanned, setScanned] = useState(false);
  const [importStatus, setImportStatus] = useState('');
  const [chkBm, setChkBm] = useState(true);
  const [chkHist, setChkHist] = useState(true);
  const [chkEng, setChkEng] = useState(true);

  useEffect(() => {
    if (isMobile) return;
    window.__fynexo_on_detected_browsers__ = (list) => {
      setScanned(true);
      setBrowsers(Array.isArray(list) ? list : []);
    };
    window.__fynexo_on_browser_import_done__ = (summary) => {
      if (!summary) return;
      setImportStatus(
        translate(zh, 'newtab.onboardingmodal.imported_from_bookmarks_history_search_eng', { v0: summary.browser || '', v1: summary.bookmarks_imported || 0, v2: summary.history_imported || 0, v3: summary.search_engines_imported || 0 }),
      );
    };
    sendIpc({ type: 'DETECT_BROWSER_PROFILES' });
  }, [zh, isMobile]);

  const finish = () => {
    onPatchConfig({ onboarding_completed: true });
    sendIpc({ type: 'PATCH_HUD_PREFS', onboarding_completed: true });
    onDone();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 pb-[calc(var(--fnx-host-bottom-offset,54px)+16px)] backdrop-blur-sm"
    >
      <div className="flex max-h-[calc(100dvh-var(--fnx-host-bottom-offset,54px)-32px)] w-full max-w-[460px] flex-col gap-4 overflow-y-auto rounded-[var(--r-xl)] border border-[var(--nt-hairline-hover)] bg-[var(--nt-surface)] p-5 shadow-2xl sm:p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-[var(--t-xs)] font-medium text-[var(--nt-dim)]">
            <span className="h-2 w-2 rounded-full bg-[var(--nt-accent)]" />
            <span>{translate(zh, 'newtab.onboardingmodal.step_of_3', { v0: step + 1 })}</span>
          </div>
          <Button size="sm" variant="ghost" onClick={finish}>
            {translate(zh, 'newtab.onboardingmodal.skip')}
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
              ? (translate(zh, 'newtab.onboardingmodal.welcome_to_fynexo'))
              : step === 1
                ? isMobile
                  ? zh ? '隐私与防护' : 'Privacy & Protection'
                  : (translate(zh, 'newtab.onboardingmodal.privacy_data_import'))
                : isMobile
                  ? zh ? '默认搜索引擎' : 'Default Search Engine'
                  : (translate(zh, 'newtab.onboardingmodal.search_power_shortcuts'))}
          </h2>
          <p className="mt-1 text-[var(--t-xs)] text-[var(--nt-dim)]">
            {step === 0
              ? (translate(zh, 'newtab.onboardingmodal.tailor_your_language_and_theme_palette_cha'))
              : step === 1
                ? isMobile
                  ? zh ? '内置智能历史隐私过滤与默认广告拦截，随时可在设置中调整。' : 'Smart history privacy filtering and ad-blocking are built in and customizable anytime.'
                  : (translate(zh, 'newtab.onboardingmodal.smart_history_privacy_is_built_in_plus_one'))
                : isMobile
                  ? zh ? '选择你常用的默认搜索引擎，开始高效浏览。' : 'Pick your default search engine to get started.'
                  : (translate(zh, 'newtab.onboardingmodal.pick_your_default_search_engine_and_three'))}
          </p>
        </div>

        {step === 0 && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <span className="text-[var(--t-xs)] font-medium text-[var(--nt-dim)]">{translate(zh, 'newtab.onboardingmodal.interface_language')}</span>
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
              <span className="text-[var(--t-xs)] font-medium text-[var(--nt-dim)]">{translate(zh, 'newtab.onboardingmodal.theme_palette')}</span>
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
                  {translate(zh, 'newtab.onboardingmodal.smart_privacy_history_filter')}
                </div>
                <div className="text-[var(--t-2xs)] text-[var(--nt-dim)]">
                  {translate(zh, 'newtab.onboardingmodal.automatically_omit_sensitive_sites_from_hi')}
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

            {!isMobile && (
            <div className="flex flex-col gap-2 rounded-[var(--r-md)] border border-[var(--nt-hairline)] bg-[var(--nt-bg)] p-3">
              <div className="flex items-center justify-between">
                <span className="text-[var(--t-xs)] font-semibold text-[var(--nt-fg)]">
                  {translate(zh, 'newtab.onboardingmodal.one_click_browser_migration')}
                </span>
                <div className="flex gap-1.5">
                  <Button
                    size="sm"
                    onClick={() => {
                      setScanned(false);
                      sendIpc({ type: 'DETECT_BROWSER_PROFILES' });
                    }}
                  >
                    {translate(zh, 'newtab.onboardingmodal.scan')}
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
                      {translate(zh, 'newtab.onboardingmodal.import_all')}
                    </Button>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-3 text-[var(--t-2xs)] text-[var(--nt-dim)]">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={chkBm} onChange={(e) => setChkBm(e.target.checked)} />
                  {translate(zh, 'newtab.onboardingmodal.bookmarks')}
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={chkHist} onChange={(e) => setChkHist(e.target.checked)} />
                  {translate(zh, 'newtab.onboardingmodal.history')}
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={chkEng} onChange={(e) => setChkEng(e.target.checked)} />
                  {translate(zh, 'newtab.onboardingmodal.engines')}
                </label>
              </div>
              <div className="flex max-h-32 flex-col gap-1.5 overflow-y-auto pt-1">
                {browsers.length === 0 ? (
                  <div className="text-[var(--t-2xs)] text-[var(--nt-faint)]">
                    {scanned
                      ? (translate(zh, 'newtab.onboardingmodal.no_local_browser_profiles_detected'))
                      : (translate(zh, 'newtab.onboardingmodal.scanning_installed_browsers'))}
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
                        {translate(zh, 'newtab.onboardingmodal.import')}
                      </Button>
                    </div>
                  ))
                )}
              </div>
              {importStatus && <div className="text-[var(--t-2xs)] text-[var(--fnx-success)]">{importStatus}</div>}
            </div>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <span className="text-[var(--t-xs)] font-medium text-[var(--nt-dim)]">{translate(zh, 'newtab.onboardingmodal.default_search_engine')}</span>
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
            {!isMobile && (
            <div className="grid grid-cols-3 gap-2">
              {[
                ['Ctrl+K', translate(zh, 'newtab.onboardingmodal.command_palette')],
                ['Ctrl+Shift+N', translate(zh, 'newtab.onboardingmodal.inprivate_window')],
                ['Alt+Shift+H', translate(zh, 'newtab.onboardingmodal.boss_key')],
              ].map(([kbd, desc]) => (
                <div key={kbd} className="flex flex-col items-center gap-1 rounded-[var(--r-md)] border border-[var(--nt-hairline)] bg-[var(--nt-bg)] p-2.5 text-center">
                  <kbd className="rounded-[var(--r-xs)] border border-[var(--nt-hairline-hover)] px-1.5 py-0.5 font-mono text-[var(--t-2xs)] text-[var(--nt-fg)]">
                    {kbd}
                  </kbd>
                  <span className="text-[var(--t-2xs)] text-[var(--nt-dim)]">{desc}</span>
                </div>
              ))}
            </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-between pt-2">
          <Button variant="ghost" className={step === 0 ? 'invisible' : ''} onClick={() => setStep((s) => Math.max(0, s - 1))}>
            {translate(zh, 'newtab.onboardingmodal.back')}
          </Button>
          <Button variant="primary" onClick={() => (step < 2 ? setStep((s) => s + 1) : finish())}>
            {step < 2 ? (translate(zh, 'newtab.onboardingmodal.continue')) : (translate(zh, 'newtab.onboardingmodal.get_started'))}
          </Button>
        </div>
      </div>
    </div>
  );
};
