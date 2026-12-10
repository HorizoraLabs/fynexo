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
   const host = (boot.host || '').trim() || (zh ? '未知域名' : 'Unknown host');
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
            badge: zh
               ? '内容过滤 · 赌博与高风险站点'
               : 'Content Filter · Gambling Blocked',
            title: zh
               ? '已拦截赌博或高风险网站'
               : 'Gambling & high-risk site blocked',
            desc: zh
               ? 'Fynexo 内容安全过滤器已阻止访问此赌博/博彩类站点。如需调整策略，可在设置中更改内容过滤等级。'
               : 'Fynexo Content Safety Filter blocked access to this gambling/betting website. You can adjust filter rules in Settings.',
            tone: '#ef4444',
            allowAction: '' as '' | 'allow_content' | 'remove_blacklist',
         };
      }
      if (reason === 'adult_unverified') {
         return {
            badge: zh
               ? '内容过滤 · 适中模式（仅已验证 18+）'
               : 'Content Filter · Moderate (Verified Only)',
            title: zh
               ? '已拦截未验证的 18+ 网站'
               : 'Unverified 18+ site blocked',
            desc: zh
               ? '当前内容过滤为「适中（默认）」模式，仅放行安全网站、已验证的主流 18+ 平台以及你的过滤白名单。如果确认此站点安全，可将其加入过滤白名单。'
               : 'Content Filter is set to Moderate (default), allowing safe sites, verified mainstream 18+ platforms, and your allowlist. If you trust this site, you can add it to your allowlist.',
            tone: '#f59e0b',
            allowAction: 'allow_content' as const,
         };
      }
      if (reason === 'adult_strict') {
         return {
            badge: zh
               ? '内容过滤 · 严格模式（仅限安全站点）'
               : 'Content Filter · Strict (Safe Only)',
            title: zh
               ? '严格模式已拦截此 18+ 网站'
               : '18+ site blocked by Strict Filter',
            desc: zh
               ? '当前内容过滤为「严格（仅限安全网站）」模式，所有 18+ 及赌博网站均不可访问。如需修改，请前往设置。'
               : 'Content Filter is set to Strict (Safe Sites Only). All 18+ and gambling websites are blocked. Change this mode in Settings if needed.',
            tone: '#ef4444',
            allowAction: '' as const,
         };
      }
      return {
         badge: zh
            ? '站点黑名单 · 已禁止访问'
            : 'Site Blacklist · Access Denied',
         title: zh
            ? '此网站已被加入黑名单'
            : 'This website is on your Blacklist',
         desc: zh
            ? '该域名位于你的 Fynexo 站点黑名单中，已彻底阻断页面加载与子资源请求。'
            : 'This domain is on your Fynexo Site Blacklist. Both page navigation and background requests are completely blocked.',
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
         className="flex min-h-screen items-center justify-center bg-(--fnx-bg) p-6 text-(--fnx-fg)"
      >
         <main
            className="w-full max-w-123 rounded-(--r-xl) border border-(--fnx-border) bg-(--fnx-panel) p-7 shadow-2xl"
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
                  {zh ? '返回上一页' : 'Go Back'}
               </Button>
               <Button
                  onClick={() =>
                     sendIpc({ type: 'NAVIGATE', url: 'fynexo://newtab' })
                  }
               >
                  <Home className="h-3.5 w-3.5" />
                  {zh ? '返回起始页' : 'Back to Start Page'}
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
                  {zh ? '管理护盾设置' : 'Manage Shield'}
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
                     {zh
                        ? '加入过滤白名单并继续访问'
                        : 'Add to Allowlist & Continue'}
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
                     {zh ? '从黑名单移除并访问' : 'Remove from Blacklist'}
                  </Button>
               )}
            </div>

            {pinLocked && (
               <div className="mt-4 flex items-start gap-2 rounded-(--r-md) border border-(--fnx-border) bg-(--fnx-surface) px-3 py-2.5 text-[12px] leading-relaxed text-(--fnx-muted)">
                  <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                     {zh
                        ? '已启用安全过滤 PIN 锁：如需修改白名单或解除黑名单，请前往设置验证 PIN 后操作。'
                        : 'Shield PIN lock is active. Verify your PIN in Settings to modify filters or blacklist.'}
                  </span>
               </div>
            )}
         </main>
      </div>
   );
};
