import React, { useEffect, useState } from 'react';
import {
   ArrowLeft,
   Home,
   Lock,
   Settings,
   ShieldAlert,
   ShieldOff,
} from 'lucide-react';
import { Button } from '@/components/Primitives';
import { isZhLocale, sendIpc, syncDocLangAndTitle } from '@/lib/ipc';
import { applyThemeAndTokens } from '@/lib/theme';
import type { BootPayload, ThemeColors } from '@/lib/types';
import { translate } from '@/lib/i18n';

interface BlockedBootPayload {
   reason?:
      | 'blacklist'
      | 'gambling'
      | 'adult_unverified'
      | 'adult_strict'
      | string;
   host?: string;
   target_url?: string;
   zh?: boolean;
   pin_locked?: boolean;
   active_theme?: ThemeColors;
}

export const BlockedApp: React.FC = () => {
   const initial = ((window as unknown as Record<string, unknown>)
      .__FNX_BOOT__ || {}) as BlockedBootPayload;
   const [boot, setBoot] = useState<BlockedBootPayload>(initial);
   const [busy, setBusy] = useState(false);

   const zh = Boolean(boot.zh);
   const reason = boot.reason || 'blacklist';
   const host = (boot.host || '').trim() || (translate(zh, 'blocked.unknown_host'));
   const targetUrl = boot.target_url || '';
   const pinLocked = Boolean(boot.pin_locked);

   useEffect(() => {
      applyThemeAndTokens(undefined, boot.active_theme, undefined);
      syncDocLangAndTitle(
         zh,
         `已拦截访问 · ${host} · Fynexo`,
         `Blocked · ${host} · Fynexo`,
      );
   }, [boot.active_theme, host, zh]);

   useEffect(() => {
      window.__fynexo_on_settings_runtime__ = (rt: BootPayload) => {
         if (!rt) return;
         setBoot((prev) => ({
            ...prev,
            active_theme: rt.active_theme ?? prev.active_theme,
            zh: rt.config?.language ? isZhLocale(rt.config.language) : prev.zh,
            pin_locked:
               rt.shield_pin_set !== undefined
                  ? Boolean(rt.shield_pin_set && !rt.shield_pin_unlocked)
                  : prev.pin_locked,
         }));
         setBusy(false);
      };
   }, []);

   const meta = (() => {
      if (reason === 'gambling') {
         return {
            badge: translate(zh, 'blocked.content_filter_gambling_blocked'),
            title: translate(zh, 'blocked.gambling_high_risk_site_blocked'),
            desc: translate(zh, 'blocked.fynexo_content_safety_filter_blocked_acces'),
            tone: '#ef4444',
            allowAction: '' as '' | 'allow_content' | 'remove_blacklist',
         };
      }
      if (reason === 'adult_unverified') {
         return {
            badge: translate(zh, 'blocked.content_filter_moderate_verified_only'),
            title: translate(zh, 'blocked.unverified_18_site_blocked'),
            desc: translate(zh, 'blocked.content_filter_is_set_to_moderate_default'),
            tone: '#f59e0b',
            allowAction: 'allow_content' as const,
         };
      }
      if (reason === 'adult_strict') {
         return {
            badge: translate(zh, 'blocked.content_filter_strict_safe_only'),
            title: translate(zh, 'blocked.18_site_blocked_by_strict_filter'),
            desc: translate(zh, 'blocked.content_filter_is_set_to_strict_safe_sites'),
            tone: '#ef4444',
            allowAction: '' as const,
         };
      }
      return {
         badge: translate(zh, 'blocked.site_blacklist_access_denied'),
         title: translate(zh, 'blocked.this_website_is_on_your_blacklist'),
         desc: translate(zh, 'blocked.this_domain_is_on_your_fynexo_site_blackli'),
         tone: '#ef4444',
         allowAction: 'remove_blacklist' as const,
      };
   })();

   const handleGoBack = () => {
      if (window.history.length > 1) {
         window.history.back();
      } else {
         sendIpc({ type: 'NAVIGATE', url: 'fynexo://newtab' });
      }
   };

   return (
      <div
         data-fnx="blocked-page"
         className="flex min-h-[calc(100dvh-var(--fnx-host-top-offset,0px)-var(--fnx-host-bottom-offset,0px))] items-center justify-center bg-(--fnx-bg) p-4 sm:p-6 text-(--fnx-fg)"
      >
         <main
            className="fnx-anim-rise w-full max-w-123 rounded-(--r-xl) border border-(--fnx-border) bg-(--fnx-panel) p-7 shadow-2xl"
            style={{ borderTopWidth: '2px', borderTopColor: meta.tone }}
         >
            <div className="flex items-center gap-3">
               <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-(--r-md) border"
                  style={{
                     color: meta.tone,
                     borderColor: `${meta.tone}55`,
                     background: `${meta.tone}1c`,
                  }}
               >
                  {reason === 'adult_unverified' ? (
                     <ShieldAlert className="h-5 w-5" />
                  ) : (
                     <ShieldOff className="h-5 w-5" />
                  )}
               </div>
               <span
                  className="inline-flex items-center rounded-(--r-sm) border px-2.5 py-0.5 text-[11.5px] font-semibold"
                  style={{
                     color: meta.tone,
                     borderColor: `${meta.tone}44`,
                     background: `${meta.tone}18`,
                  }}
               >
                  {meta.badge}
               </span>
            </div>

            <h1 className="mt-4 text-[19px] font-semibold tracking-tight text-(--fnx-fg)">
               {meta.title}
            </h1>

            <div className="mt-3 break-all rounded-(--r-md) border border-(--fnx-border) bg-(--fnx-surface) px-3 py-2 font-mono text-[12.5px] text-(--fnx-fg)">
               {host}
            </div>

            <p className="mt-3 text-[13.5px] leading-relaxed text-(--fnx-secondary)">
               {meta.desc}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-2">
               <Button variant="primary" onClick={handleGoBack}>
                  <ArrowLeft className="h-3.5 w-3.5" />
                  {translate(zh, 'blocked.go_back')}
               </Button>
               <Button
                  onClick={() =>
                     sendIpc({ type: 'NAVIGATE', url: 'fynexo://newtab' })
                  }
               >
                  <Home className="h-3.5 w-3.5" />
                  {translate(zh, 'blocked.back_to_start_page')}
               </Button>
               <Button
                  onClick={() =>
                     sendIpc({
                        type: 'NAVIGATE',
                        url: 'fynexo://settings#sec-rules',
                     })
                  }
               >
                  <Settings className="h-3.5 w-3.5" />
                  {translate(zh, 'blocked.manage_shield')}
               </Button>

               {!pinLocked && meta.allowAction === 'allow_content' && (
                  <Button
                     disabled={busy}
                     onClick={() => {
                        setBusy(true);
                        sendIpc({
                           type: 'SHIELD_ADD_CONTENT_ALLOW',
                           host,
                           url: targetUrl,
                        });
                        window.setTimeout(() => setBusy(false), 2000);
                     }}
                  >
                     {translate(zh, 'blocked.add_to_allowlist_continue')}
                  </Button>
               )}

               {!pinLocked && meta.allowAction === 'remove_blacklist' && (
                  <Button
                     variant="ghost"
                     disabled={busy}
                     onClick={() => {
                        setBusy(true);
                        sendIpc({
                           type: 'SHIELD_REMOVE_BLACKLIST',
                           host,
                           url: targetUrl,
                        });
                        window.setTimeout(() => setBusy(false), 2000);
                     }}
                  >
                     {translate(zh, 'blocked.remove_from_blacklist')}
                  </Button>
               )}
            </div>

            {pinLocked && (
               <div className="mt-4 flex items-start gap-2 rounded-(--r-md) border border-(--fnx-border) bg-(--fnx-surface) px-3 py-2.5 text-[12px] leading-relaxed text-(--fnx-muted)">
                  <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                     {translate(zh, 'blocked.shield_pin_lock_is_active_verify_your_pin')}
                  </span>
               </div>
            )}
         </main>
      </div>
   );
};
