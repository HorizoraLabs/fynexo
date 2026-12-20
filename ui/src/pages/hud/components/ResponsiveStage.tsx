import React, { useEffect, useRef, useState } from 'react';
import {
   Camera,
   Columns2,
   Hand,
   Monitor,
   MonitorSmartphone,
   Moon,
   Pipette,
   RotateCw,
   Ruler,
   Sun,
   Wifi,
   WifiOff,
   X,
} from 'lucide-react';
import { translate } from '../../../lib/i18n';
import { hudIpc, type ResponsiveState } from '../HudContext';

export interface DevicePreset {
   id: string;
   label: string;
   width: number;
   height: number;
   dpr: number;
   mobile: boolean;
}

export const DEVICE_PRESETS: DevicePreset[] = [
   { id: 'responsive', label: 'Responsive', width: 430, height: 760, dpr: 2, mobile: true },
   { id: 'iphonese', label: 'iPhone SE', width: 375, height: 667, dpr: 2, mobile: true },
   { id: 'iphone15', label: 'iPhone 15 / 16', width: 390, height: 844, dpr: 3, mobile: true },
   { id: 'iphone16pm', label: 'iPhone 16 Pro Max', width: 430, height: 932, dpr: 3, mobile: true },
   { id: 'pixel8', label: 'Pixel 8', width: 412, height: 915, dpr: 3, mobile: true },
   { id: 'ipadmini', label: 'iPad Mini', width: 768, height: 1024, dpr: 2, mobile: true },
   { id: 'ipadair', label: 'iPad Air', width: 820, height: 1180, dpr: 2, mobile: true },
   { id: 'laptop', label: 'Laptop 1280', width: 1280, height: 800, dpr: 1, mobile: false },
   { id: 'desktop', label: 'Desktop 1440', width: 1440, height: 900, dpr: 1, mobile: false },
];

const ZOOM_OPTIONS = [0, 0.5, 0.75, 1.0, 1.25, 1.5];
const DPR_CYCLE = [1, 2, 3];
const SCHEME_CYCLE: Array<'auto' | 'light' | 'dark'> = ['auto', 'light', 'dark'];

function getBreakpointTag(width: number): string {
   if (width < 640) return 'xs';
   if (width < 768) return 'sm';
   if (width < 1024) return 'md';
   if (width < 1280) return 'lg';
   if (width < 1536) return 'xl';
   return '2xl';
}

interface ResponsiveStageProps {
   areaLeft: number;
   areaTop: number;
   pageW: number;
   pageH: number;
   zh: boolean;
   state: ResponsiveState;
   setStateLocal: (next: ResponsiveState) => void;
   requestLayoutSync: () => void;
   pickScreenColor: () => void;
}

export const ResponsiveStage: React.FC<ResponsiveStageProps> = ({
   areaLeft,
   areaTop,
   pageW,
   pageH,
   zh,
   state,
   setStateLocal,
   requestLayoutSync,
   pickScreenColor,
}) => {
   const [wDraft, setWDraft] = useState(String(state.width));
   const [hDraft, setHDraft] = useState(String(state.height));
   const [dragging, setDragging] = useState<'left' | 'right' | 'bottom' | 'corner' | null>(null);
   const dragRafRef = useRef<number | null>(null);
   const pendingStateRef = useRef<ResponsiveState | null>(null);

   useEffect(() => {
      setWDraft(String(state.width));
      setHDraft(String(state.height));
   }, [state.width, state.height]);

   useEffect(() => {
      return () => {
         if (dragRafRef.current !== null) {
            window.cancelAnimationFrame(dragRafRef.current);
            dragRafRef.current = null;
         }
      };
   }, []);

   const applyState = (next: ResponsiveState) => {
      const clamped: ResponsiveState = {
         active: next.active,
         width: Math.max(240, Math.min(3840, Math.round(next.width))),
         height: Math.max(240, Math.min(2160, Math.round(next.height))),
         dpr: Math.max(1, Math.min(3, next.dpr)),
         mobile: Boolean(next.mobile),
         zoom: Math.max(0, Math.min(2, next.zoom)),
         preset: next.preset || 'responsive',
         network: next.network || 'none',
         color_scheme: next.color_scheme || 'auto',
         dual_view: Boolean(next.dual_view),
      };
      setStateLocal(clamped);
      hudIpc({ type: 'SET_RESPONSIVE_MODE', ...clamped });
      requestLayoutSync();
   };

   const scheduleDragUpdate = (next: ResponsiveState) => {
      pendingStateRef.current = next;
      if (dragRafRef.current !== null) return;
      dragRafRef.current = window.requestAnimationFrame(() => {
         dragRafRef.current = null;
         const latest = pendingStateRef.current;
         pendingStateRef.current = null;
         if (latest) applyState(latest);
      });
   };

   // Exact layout math mirroring Rust BrowserWindow::responsive_viewport_metrics
   const barH = 40;
   const stageW = Math.max(120, pageW);
   const stageH = Math.max(80, pageH - barH);
   const rw = Math.max(240, Math.min(3840, state.width));
   const rh = Math.max(240, Math.min(2160, state.height));
   const bpTag = getBreakpointTag(rw);

   const isDual = state.dual_view && stageW >= 540;

   const dotBgStyle = (offX: number, offY: number): React.CSSProperties => ({
      backgroundColor: 'var(--fnx-bg)',
      backgroundImage:
         'radial-gradient(color-mix(in srgb, var(--fnx-fg) 10%, transparent) 1px, transparent 1px)',
      backgroundSize: '16px 16px',
      backgroundPosition: `${-offX}px ${-offY}px`,
   });

   const commitDimensions = () => {
      const parsedW = parseInt(wDraft, 10);
      const parsedH = parseInt(hDraft, 10);
      const nextW = Number.isFinite(parsedW)
         ? Math.max(240, Math.min(3840, parsedW))
         : state.width;
      const nextH = Number.isFinite(parsedH)
         ? Math.max(240, Math.min(2160, parsedH))
         : state.height;
      setWDraft(String(nextW));
      setHDraft(String(nextH));
      if (nextW !== state.width || nextH !== state.height) {
         applyState({
            ...state,
            width: nextW,
            height: nextH,
            preset: 'responsive',
         });
      }
   };

   const handleDimKeyDown = (
      axis: 'w' | 'h',
      e: React.KeyboardEvent<HTMLInputElement>,
   ) => {
      if (e.key === 'Enter') {
         e.currentTarget.blur();
         commitDimensions();
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
         e.preventDefault();
         const step = e.shiftKey ? 10 : 1;
         const delta = e.key === 'ArrowUp' ? step : -step;
         if (axis === 'w') {
            applyState({
               ...state,
               width: Math.max(240, Math.min(3840, state.width + delta)),
               preset: 'responsive',
            });
         } else {
            applyState({
               ...state,
               height: Math.max(240, Math.min(2160, state.height + delta)),
               preset: 'responsive',
            });
         }
      }
   };

   // Compute Single-Mode metrics (also used for toolbar Fit % display)
   const padX = stageW > 320 ? 28 : 14;
   const padY = stageH > 260 ? 22 : 12;
   const availW = Math.max(120, stageW - padX * 2);
   const availH = Math.max(120, stageH - padY * 2);
   const maxFit = Math.min(availW / rw, availH / rh);
   const effScale =
      state.zoom <= 0.001
         ? Math.max(0.15, Math.min(1.0, maxFit))
         : Math.max(0.15, Math.min(2.0, Math.min(state.zoom, maxFit)));
   const frameW = Math.max(120, Math.min(availW, Math.round(rw * effScale)));
   const frameH = Math.max(120, Math.min(availH, Math.round(rh * effScale)));
   const frameOffX = Math.max(0, Math.floor((stageW - frameW) / 2));
   const frameOffY = barH + Math.max(0, Math.floor((stageH - frameH) / 2));
   const effPct = Math.round(effScale * 100);

   // Compute Dual-Mode metrics mirroring Rust
   const dualPadX = 20;
   const dualPadTop = 26;
   const dualPadBot = 16;
   const dualMidGap = 20;
   const dualUsableW = Math.max(200, stageW - dualPadX * 2 - dualMidGap);
   const dualUsableH = Math.max(120, stageH - dualPadTop - dualPadBot);
   const leftSlotW = Math.max(
      160,
      Math.min(Math.max(160, dualUsableW - 180), Math.round(dualUsableW * 0.34)),
   );
   const rightSlotW = Math.max(160, dualUsableW - leftSlotW);

   const leftScale = Math.max(0.15, Math.min(1.0, leftSlotW / rw, dualUsableH / rh));
   const leftFrameW = Math.max(120, Math.min(leftSlotW, Math.round(rw * leftScale)));
   const leftFrameH = Math.max(120, Math.min(dualUsableH, Math.round(rh * leftScale)));
   const leftOffX = dualPadX + Math.max(0, Math.floor((leftSlotW - leftFrameW) / 2));
   const leftOffY = barH + dualPadTop + Math.max(0, Math.floor((dualUsableH - leftFrameH) / 2));

   const dw = 1280;
   const dh = 800;
   const rightScale = Math.max(0.15, Math.min(1.0, rightSlotW / dw, dualUsableH / dh));
   const rightFrameW = Math.max(160, Math.min(rightSlotW, Math.round(dw * rightScale)));
   const rightFrameH = Math.max(120, Math.min(dualUsableH, Math.round(dh * rightScale)));
   const rightOffX =
      dualPadX + leftSlotW + dualMidGap + Math.max(0, Math.floor((rightSlotW - rightFrameW) / 2));
   const rightOffY = barH + dualPadTop + Math.max(0, Math.floor((dualUsableH - rightFrameH) / 2));
   const splitColX = dualPadX + leftSlotW + Math.floor(dualMidGap / 2);

   const startResizeDrag = (
      mode: 'left' | 'right' | 'bottom' | 'corner',
      e: React.PointerEvent<HTMLDivElement>,
   ) => {
      e.preventDefault();
      e.stopPropagation();
      const target = e.currentTarget;
      try {
         target.setPointerCapture(e.pointerId);
      } catch {
         // ignore
      }
      setDragging(mode);
      const startX = e.clientX;
      const startY = e.clientY;
      const startW = state.width;
      const startH = state.height;
      const startScale = Math.max(0.2, effScale);
      const snap = (val: number, shift: boolean) =>
         shift ? Math.round(val / 10) * 10 : Math.round(val);

      const onMove = (ev: PointerEvent) => {
         let nextW = startW;
         let nextH = startH;
         if (mode === 'right' || mode === 'corner') {
            nextW = snap(startW + ((ev.clientX - startX) * 2) / startScale, ev.shiftKey);
         } else if (mode === 'left') {
            nextW = snap(startW + ((startX - ev.clientX) * 2) / startScale, ev.shiftKey);
         }
         if (mode === 'bottom' || mode === 'corner') {
            nextH = snap(startH + ((ev.clientY - startY) * 2) / startScale, ev.shiftKey);
         }
         nextW = Math.max(240, Math.min(3840, nextW));
         nextH = Math.max(240, Math.min(2160, nextH));
         scheduleDragUpdate({
            ...state,
            width: nextW,
            height: nextH,
            preset: 'responsive',
         });
      };

      const onUp = (ev: PointerEvent) => {
         try {
            target.releasePointerCapture(ev.pointerId);
         } catch {
            // ignore
         }
         target.removeEventListener('pointermove', onMove);
         target.removeEventListener('pointerup', onUp);
         target.removeEventListener('pointercancel', onUp);
         if (dragRafRef.current !== null) {
            window.cancelAnimationFrame(dragRafRef.current);
            dragRafRef.current = null;
         }
         const finalState = pendingStateRef.current;
         pendingStateRef.current = null;
         if (finalState) applyState(finalState);
         setDragging(null);
      };

      target.addEventListener('pointermove', onMove);
      target.addEventListener('pointerup', onUp);
      target.addEventListener('pointercancel', onUp);
   };

   const toolbarBar = (
      <div
         style={{ height: `${barH}px` }}
         className="flex items-center justify-between gap-2 overflow-x-auto border-b border-(--fnx-border) bg-(--fnx-panel) px-3 text-[11.5px] text-(--fnx-secondary)"
      >
         {/* Left: Badge + Device Preset */}
         <div className="flex shrink-0 items-center gap-1.5">
            <span className="hidden items-center gap-1.5 font-medium text-(--fnx-fg) lg:inline-flex">
               <MonitorSmartphone className="h-3.5 w-3.5 text-(--fnx-accent)" />
               <span>{translate(zh, 'hud.responsive.title')}</span>
            </span>
            <select
               value={
                  DEVICE_PRESETS.some((p) => p.id === state.preset)
                     ? state.preset
                     : 'responsive'
               }
               onChange={(e) => {
                  const picked = DEVICE_PRESETS.find((p) => p.id === e.target.value);
                  if (!picked) return;
                  if (picked.id === 'responsive') {
                     applyState({ ...state, preset: 'responsive' });
                  } else {
                     applyState({
                        ...state,
                        preset: picked.id,
                        width: picked.width,
                        height: picked.height,
                        dpr: picked.dpr,
                        mobile: picked.mobile,
                        zoom: 0,
                     });
                  }
               }}
               title={translate(zh, 'hud.responsive.preset_tooltip')}
               className="h-6.5 max-w-[142px] cursor-pointer rounded-(--r-sm) border border-(--fnx-border) bg-(--fnx-surface) px-2 text-[11.5px] text-(--fnx-fg) outline-none focus:border-(--fnx-accent)"
            >
               {DEVICE_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                     {p.id === 'responsive'
                        ? translate(zh, 'hud.responsive.preset_responsive')
                        : p.label}
                  </option>
               ))}
            </select>
         </div>

         {/* Center: W×H + Rotate + Zoom + DPR + Touch + Network + Color Scheme + Breakpoint */}
         <div className="flex shrink-0 items-center gap-1.5">
            <div className="flex items-center gap-1 rounded-(--r-sm) border border-(--fnx-border) bg-(--fnx-surface) px-1.5 py-0.5 font-mono text-[11px] tabular-nums">
               <input
                  type="text"
                  inputMode="numeric"
                  value={wDraft}
                  onChange={(e) =>
                     setWDraft(e.target.value.replace(/[^\d]/g, '').slice(0, 4))
                  }
                  onBlur={commitDimensions}
                  onKeyDown={(e) => handleDimKeyDown('w', e)}
                  aria-label="Viewport width"
                  className="w-10 bg-transparent text-center text-(--fnx-fg) outline-none"
               />
               <span className="text-(--fnx-muted)">×</span>
               <input
                  type="text"
                  inputMode="numeric"
                  value={hDraft}
                  onChange={(e) =>
                     setHDraft(e.target.value.replace(/[^\d]/g, '').slice(0, 4))
                  }
                  onBlur={commitDimensions}
                  onKeyDown={(e) => handleDimKeyDown('h', e)}
                  aria-label="Viewport height"
                  className="w-10 bg-transparent text-center text-(--fnx-fg) outline-none"
               />
            </div>

            <button
               type="button"
               onClick={() =>
                  applyState({
                     ...state,
                     width: state.height,
                     height: state.width,
                  })
               }
               title={translate(zh, 'hud.responsive.rotate')}
               className="flex h-6.5 w-6.5 cursor-pointer items-center justify-center rounded-(--r-sm) border border-(--fnx-border) bg-(--fnx-surface) text-(--fnx-secondary) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
            >
               <RotateCw className="h-3.5 w-3.5" />
            </button>

            {!isDual && (
               <select
                  value={
                     ZOOM_OPTIONS.some((z) => Math.abs(z - state.zoom) < 0.01)
                        ? String(
                             ZOOM_OPTIONS.find((z) => Math.abs(z - state.zoom) < 0.01) ??
                                0,
                          )
                        : '0'
                  }
                  onChange={(e) => {
                     const z = parseFloat(e.target.value);
                     applyState({ ...state, zoom: Number.isFinite(z) ? z : 0 });
                  }}
                  title={translate(zh, 'hud.responsive.zoom_tooltip')}
                  className="h-6.5 cursor-pointer rounded-(--r-sm) border border-(--fnx-border) bg-(--fnx-surface) px-1.5 font-mono text-[11px] tabular-nums text-(--fnx-fg) outline-none focus:border-(--fnx-accent)"
               >
                  <option value="0">
                     {translate(zh, 'hud.responsive.zoom_fit', { v0: String(effPct) })}
                  </option>
                  <option value="0.5">50%</option>
                  <option value="0.75">75%</option>
                  <option value="1">100%</option>
                  <option value="1.25">125%</option>
                  <option value="1.5">150%</option>
               </select>
            )}

            <button
               type="button"
               onClick={() => {
                  const idx = DPR_CYCLE.findIndex((d) => Math.abs(d - state.dpr) < 0.1);
                  applyState({ ...state, dpr: DPR_CYCLE[(idx + 1) % DPR_CYCLE.length] });
               }}
               title={translate(zh, 'hud.responsive.dpr_tooltip')}
               className="inline-flex h-6.5 cursor-pointer items-center rounded-(--r-sm) border border-(--fnx-border) bg-(--fnx-surface) px-1.5 font-mono text-[11px] tabular-nums text-(--fnx-secondary) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
            >
               {state.dpr}x
            </button>

            <button
               type="button"
               onClick={() => applyState({ ...state, mobile: !state.mobile })}
               title={translate(zh, 'hud.responsive.touch_tooltip')}
               className={`inline-flex h-6.5 cursor-pointer items-center gap-1 rounded-(--r-sm) border px-1.5 text-[11px] font-medium transition-colors ${
                  state.mobile
                     ? 'border-(--fnx-accent)/50 bg-(--fnx-accent-bg) text-(--fnx-accent)'
                     : 'border-(--fnx-border) bg-(--fnx-surface) text-(--fnx-muted) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)'
               }`}
            >
               <Hand className="h-3 w-3" />
            </button>

            {/* Network Throttling Select */}
            <div className="relative flex items-center">
               {state.network === 'offline' ? (
                  <WifiOff className="pointer-events-none absolute left-1.5 h-3 w-3 text-[#f87171]" />
               ) : (
                  <Wifi
                     className={`pointer-events-none absolute left-1.5 h-3 w-3 ${
                        state.network !== 'none'
                           ? 'text-[#fbbf24]'
                           : 'text-(--fnx-muted)'
                     }`}
                  />
               )}
               <select
                  value={state.network}
                  onChange={(e) => {
                     const v = e.target.value;
                     const net =
                        v === 'fast4g' || v === 'slow3g' || v === 'offline' ? v : 'none';
                     applyState({ ...state, network: net });
                  }}
                  title={translate(zh, 'hud.responsive.network_tooltip')}
                  className={`h-6.5 cursor-pointer rounded-(--r-sm) border bg-(--fnx-surface) pr-1.5 pl-5.5 text-[11px] outline-none focus:border-(--fnx-accent) ${
                     state.network === 'offline'
                        ? 'border-[#ef4444]/50 text-[#f87171]'
                        : state.network !== 'none'
                          ? 'border-[#f59e0b]/50 text-[#fbbf24]'
                          : 'border-(--fnx-border) text-(--fnx-secondary)'
                  }`}
               >
                  <option value="none">
                     {translate(zh, 'hud.responsive.net_online')}
                  </option>
                  <option value="fast4g">Fast 4G</option>
                  <option value="slow3g">Slow 3G</option>
                  <option value="offline">
                     {translate(zh, 'hud.responsive.net_offline')}
                  </option>
               </select>
            </div>

            {/* prefers-color-scheme Toggle */}
            <button
               type="button"
               onClick={() => {
                  const idx = SCHEME_CYCLE.indexOf(state.color_scheme);
                  const nextScheme = SCHEME_CYCLE[(idx + 1) % SCHEME_CYCLE.length];
                  applyState({ ...state, color_scheme: nextScheme });
               }}
               title={translate(zh, 'hud.responsive.color_scheme_tooltip', {
                  v0: state.color_scheme,
               })}
               className={`inline-flex h-6.5 cursor-pointer items-center gap-1 rounded-(--r-sm) border px-1.5 text-[11px] transition-colors ${
                  state.color_scheme !== 'auto'
                     ? 'border-(--fnx-accent)/50 bg-(--fnx-accent-bg) text-(--fnx-accent)'
                     : 'border-(--fnx-border) bg-(--fnx-surface) text-(--fnx-secondary) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)'
               }`}
            >
               {state.color_scheme === 'light' ? (
                  <Sun className="h-3.5 w-3.5" />
               ) : state.color_scheme === 'dark' ? (
                  <Moon className="h-3.5 w-3.5" />
               ) : (
                  <Monitor className="h-3.5 w-3.5" />
               )}
               <span className="hidden xl:inline capitalize">{state.color_scheme}</span>
            </button>

            <span
               title={translate(zh, 'hud.responsive.breakpoint_tooltip')}
               className="hidden h-6.5 items-center rounded-(--r-sm) border border-(--fnx-border) bg-(--fnx-surface)/70 px-1.5 font-mono text-[10.5px] font-semibold text-(--fnx-accent) uppercase md:inline-flex"
            >
               {bpTag}
            </span>
         </div>

         {/* Right: Dual-View + Screenshot + Ruler + Eyedropper + Close */}
         <div className="flex shrink-0 items-center gap-1">
            <button
               type="button"
               onClick={() => applyState({ ...state, dual_view: !state.dual_view })}
               title={translate(zh, 'hud.responsive.dual_view_tooltip')}
               className={`inline-flex h-6.5 cursor-pointer items-center gap-1 rounded-(--r-sm) border px-2 text-[11px] font-medium transition-colors ${
                  state.dual_view
                     ? 'border-(--fnx-accent)/50 bg-(--fnx-accent-bg) text-(--fnx-accent)'
                     : 'border-(--fnx-border) bg-(--fnx-surface) text-(--fnx-secondary) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)'
               }`}
            >
               <Columns2 className="h-3.5 w-3.5" />
               <span className="hidden xl:inline">
                  {translate(zh, 'hud.responsive.dual_view')}
               </span>
            </button>

            <button
               type="button"
               onClick={() => hudIpc({ type: 'CAPTURE_VIEWPORT_SCREENSHOT' })}
               title={translate(zh, 'hud.responsive.screenshot_tooltip')}
               className="flex h-6.5 w-6.5 cursor-pointer items-center justify-center rounded-(--r-sm) border border-(--fnx-border) bg-(--fnx-surface) text-(--fnx-secondary) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
            >
               <Camera className="h-3.5 w-3.5" />
            </button>

            <button
               type="button"
               onClick={() =>
                  hudIpc({
                     type: 'CONTENT_ACTION',
                     action: 'toggle_dev_ruler',
                     payload: {},
                  })
               }
               title={translate(zh, 'hud.dev.element_ruler')}
               className="flex h-6.5 w-6.5 cursor-pointer items-center justify-center rounded-(--r-sm) border border-(--fnx-border) bg-(--fnx-surface) text-(--fnx-secondary) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
            >
               <Ruler className="h-3.5 w-3.5" />
            </button>

            <button
               type="button"
               onClick={pickScreenColor}
               title={translate(zh, 'hud.dev.eyedropper')}
               className="flex h-6.5 w-6.5 cursor-pointer items-center justify-center rounded-(--r-sm) border border-(--fnx-border) bg-(--fnx-surface) text-(--fnx-secondary) hover:bg-(--fnx-hover) hover:text-(--fnx-fg)"
            >
               <Pipette className="h-3.5 w-3.5" />
            </button>

            <button
               type="button"
               onClick={() =>
                  hudIpc({ type: 'TOGGLE_RESPONSIVE_MODE', active: false })
               }
               title={translate(zh, 'hud.responsive.close')}
               className="flex h-6.5 w-6.5 cursor-pointer items-center justify-center rounded-(--r-sm) text-(--fnx-muted) hover:bg-[#ef4444]/15 hover:text-[#f87171]"
            >
               <X className="h-3.5 w-3.5" />
            </button>
         </div>
      </div>
   );

   if (isDual) {
      // 9-region non-overlapping picture frame for Mobile (left) + Desktop (right) dual live WebViews
      const leftColW = Math.max(0, splitColX);
      const rightColW = Math.max(0, pageW - splitColX);

      const lTopH = Math.max(0, leftOffY - barH);
      const lBotTop = leftOffY + leftFrameH;
      const lBotH = Math.max(0, pageH - lBotTop);
      const lLeftW = Math.max(0, leftOffX);
      const lRightLeft = leftOffX + leftFrameW;
      const lRightW = Math.max(0, splitColX - lRightLeft);

      const rTopH = Math.max(0, rightOffY - barH);
      const rBotTop = rightOffY + rightFrameH;
      const rBotH = Math.max(0, pageH - rBotTop);
      const rLeftW = Math.max(0, rightOffX - splitColX);
      const rRightLeft = rightOffX + rightFrameW;
      const rRightW = Math.max(0, pageW - rRightLeft);

      const leftPct = Math.round(leftScale * 100);
      const rightPct = Math.round(rightScale * 100);

      return (
         <>
            {/* 1. Full-width 40px Toolbar */}
            <div
               data-hud-region="passive"
               data-hud-radius="0"
               style={{
                  left: `${areaLeft}px`,
                  top: `${areaTop}px`,
                  width: `${pageW}px`,
                  height: `${barH}px`,
               }}
               className="fixed z-30 select-none"
            >
               {toolbarBar}
            </div>

            {/* Left Pane Frame (4 strips around Mobile cutout) */}
            {lTopH > 0 && (
               <div
                  data-hud-region="passive"
                  data-hud-radius="0"
                  style={{
                     left: `${areaLeft}px`,
                     top: `${areaTop + barH}px`,
                     width: `${leftColW}px`,
                     height: `${lTopH}px`,
                     ...dotBgStyle(0, barH),
                  }}
                  className="fixed z-30 select-none"
               >
                  <div
                     style={{ left: `${leftOffX}px`, width: `${leftFrameW}px` }}
                     className="absolute bottom-1.5 flex items-center justify-between text-[11px] font-medium text-(--fnx-secondary)"
                  >
                     <span className="truncate font-mono text-[10.5px]">
                        {translate(zh, 'hud.responsive.pane_mobile')} · {rw}×{rh} ({leftPct}%)
                     </span>
                     <span className="font-mono text-[10px] text-(--fnx-accent) uppercase">
                        {bpTag}
                     </span>
                  </div>
                  <div
                     style={{ left: `${leftOffX}px`, width: `${leftFrameW}px` }}
                     className="pointer-events-none absolute bottom-0 h-px bg-[var(--fnx-border-hover)]"
                  />
               </div>
            )}
            {lLeftW > 0 && (
               <div
                  data-hud-region="passive"
                  data-hud-radius="0"
                  style={{
                     left: `${areaLeft}px`,
                     top: `${areaTop + leftOffY}px`,
                     width: `${lLeftW}px`,
                     height: `${leftFrameH}px`,
                     ...dotBgStyle(0, leftOffY),
                  }}
                  className="fixed z-30 select-none"
               >
                  <div className="pointer-events-none absolute inset-y-0 right-0 w-px bg-[var(--fnx-border-hover)]" />
               </div>
            )}
            {lRightW > 0 && (
               <div
                  data-hud-region="passive"
                  data-hud-radius="0"
                  style={{
                     left: `${areaLeft + lRightLeft}px`,
                     top: `${areaTop + leftOffY}px`,
                     width: `${lRightW}px`,
                     height: `${leftFrameH}px`,
                     ...dotBgStyle(lRightLeft, leftOffY),
                  }}
                  className="fixed z-30 select-none"
               >
                  <div className="pointer-events-none absolute inset-y-0 left-0 w-px bg-[var(--fnx-border-hover)]" />
                  <div className="pointer-events-none absolute inset-y-0 right-0 w-px bg-(--fnx-border)" />
               </div>
            )}
            {lBotH > 0 && (
               <div
                  data-hud-region="passive"
                  data-hud-radius="0"
                  style={{
                     left: `${areaLeft}px`,
                     top: `${areaTop + lBotTop}px`,
                     width: `${leftColW}px`,
                     height: `${lBotH}px`,
                     ...dotBgStyle(0, lBotTop),
                  }}
                  className="fixed z-30 select-none"
               >
                  <div
                     style={{ left: `${leftOffX}px`, width: `${leftFrameW}px` }}
                     className="pointer-events-none absolute top-0 h-px bg-[var(--fnx-border-hover)]"
                  />
               </div>
            )}

            {/* Right Pane Frame (4 strips around Desktop 1280×800 cutout) */}
            {rTopH > 0 && (
               <div
                  data-hud-region="passive"
                  data-hud-radius="0"
                  style={{
                     left: `${areaLeft + splitColX}px`,
                     top: `${areaTop + barH}px`,
                     width: `${rightColW}px`,
                     height: `${rTopH}px`,
                     ...dotBgStyle(splitColX, barH),
                  }}
                  className="fixed z-30 select-none"
               >
                  <div
                     style={{
                        left: `${rightOffX - splitColX}px`,
                        width: `${rightFrameW}px`,
                     }}
                     className="absolute bottom-1.5 flex items-center justify-between text-[11px] font-medium text-(--fnx-secondary)"
                  >
                     <span className="truncate font-mono text-[10.5px]">
                        {translate(zh, 'hud.responsive.pane_desktop')} · {dw}×{dh} ({rightPct}%)
                     </span>
                     <span className="font-mono text-[10px] text-(--fnx-accent) uppercase">
                        XL
                     </span>
                  </div>
                  <div
                     style={{
                        left: `${rightOffX - splitColX}px`,
                        width: `${rightFrameW}px`,
                     }}
                     className="pointer-events-none absolute bottom-0 h-px bg-[var(--fnx-border-hover)]"
                  />
               </div>
            )}
            {rLeftW > 0 && (
               <div
                  data-hud-region="passive"
                  data-hud-radius="0"
                  style={{
                     left: `${areaLeft + splitColX}px`,
                     top: `${areaTop + rightOffY}px`,
                     width: `${rLeftW}px`,
                     height: `${rightFrameH}px`,
                     ...dotBgStyle(splitColX, rightOffY),
                  }}
                  className="fixed z-30 select-none"
               >
                  <div className="pointer-events-none absolute inset-y-0 right-0 w-px bg-[var(--fnx-border-hover)]" />
               </div>
            )}
            {rRightW > 0 && (
               <div
                  data-hud-region="passive"
                  data-hud-radius="0"
                  style={{
                     left: `${areaLeft + rRightLeft}px`,
                     top: `${areaTop + rightOffY}px`,
                     width: `${rRightW}px`,
                     height: `${rightFrameH}px`,
                     ...dotBgStyle(rRightLeft, rightOffY),
                  }}
                  className="fixed z-30 select-none"
               >
                  <div className="pointer-events-none absolute inset-y-0 left-0 w-px bg-[var(--fnx-border-hover)]" />
               </div>
            )}
            {rBotH > 0 && (
               <div
                  data-hud-region="passive"
                  data-hud-radius="0"
                  style={{
                     left: `${areaLeft + splitColX}px`,
                     top: `${areaTop + rBotTop}px`,
                     width: `${rightColW}px`,
                     height: `${rBotH}px`,
                     ...dotBgStyle(splitColX, rBotTop),
                  }}
                  className="fixed z-30 select-none"
               >
                  <div
                     style={{
                        left: `${rightOffX - splitColX}px`,
                        width: `${rightFrameW}px`,
                     }}
                     className="pointer-events-none absolute top-0 h-px bg-[var(--fnx-border-hover)]"
                  />
               </div>
            )}
         </>
      );
   }

   // Single-Viewport Mode (4 strips + 4 drag resize handles)
   const frameLeft = areaLeft + frameOffX;
   const frameTop = areaTop + frameOffY;
   const topStripH = Math.max(barH, frameTop - areaTop);
   const bottomStripTop = frameTop + frameH;
   const bottomStripH = Math.max(0, areaTop + pageH - bottomStripTop);
   const leftStripW = Math.max(0, frameLeft - areaLeft);
   const rightStripLeft = frameLeft + frameW;
   const rightStripW = Math.max(0, areaLeft + pageW - rightStripLeft);

   return (
      <>
         {/* Top Strip: Responsive Toolbar (40px) + Top Stage Margin */}
         <div
            data-hud-region="passive"
            data-hud-radius="0"
            style={{
               left: `${areaLeft}px`,
               top: `${areaTop}px`,
               width: `${pageW}px`,
               height: `${topStripH}px`,
               ...dotBgStyle(0, 0),
            }}
            className="fixed z-30 select-none"
         >
            {toolbarBar}
            <div
               style={{ left: `${frameOffX}px`, width: `${frameW}px` }}
               className="pointer-events-none absolute bottom-0 h-px bg-[var(--fnx-border-hover)]"
            />
         </div>

         {/* Left Strip + Left Resize Handle */}
         {leftStripW > 0 && (
            <div
               data-hud-region="passive"
               data-hud-radius="0"
               style={{
                  left: `${areaLeft}px`,
                  top: `${frameTop}px`,
                  width: `${leftStripW}px`,
                  height: `${frameH}px`,
                  ...dotBgStyle(0, topStripH),
               }}
               className="fixed z-30 select-none"
            >
               <div className="pointer-events-none absolute inset-y-0 right-0 w-px bg-[var(--fnx-border-hover)]" />
               <div
                  onPointerDown={(e) => startResizeDrag('left', e)}
                  title={translate(zh, 'hud.responsive.drag_resize_width')}
                  className={`group absolute inset-y-0 right-0 flex w-3.5 cursor-ew-resize items-center justify-center transition-colors ${
                     dragging === 'left'
                        ? 'bg-(--fnx-accent)/20'
                        : 'hover:bg-(--fnx-accent)/12'
                  }`}
               >
                  <span
                     className={`h-10 w-1 rounded-full transition-colors ${
                        dragging === 'left'
                           ? 'bg-(--fnx-accent)'
                           : 'bg-[var(--fnx-border-hover)] group-hover:bg-(--fnx-accent)'
                     }`}
                  />
               </div>
            </div>
         )}

         {/* Right Strip + Right Resize Handle */}
         {rightStripW > 0 && (
            <div
               data-hud-region="passive"
               data-hud-radius="0"
               style={{
                  left: `${rightStripLeft}px`,
                  top: `${frameTop}px`,
                  width: `${rightStripW}px`,
                  height: `${frameH}px`,
                  ...dotBgStyle(frameOffX + frameW, topStripH),
               }}
               className="fixed z-30 select-none"
            >
               <div className="pointer-events-none absolute inset-y-0 left-0 w-px bg-[var(--fnx-border-hover)]" />
               <div
                  onPointerDown={(e) => startResizeDrag('right', e)}
                  title={translate(zh, 'hud.responsive.drag_resize_width')}
                  className={`group absolute inset-y-0 left-0 flex w-3.5 cursor-ew-resize items-center justify-center transition-colors ${
                     dragging === 'right'
                        ? 'bg-(--fnx-accent)/20'
                        : 'hover:bg-(--fnx-accent)/12'
                  }`}
               >
                  <span
                     className={`h-10 w-1 rounded-full transition-colors ${
                        dragging === 'right'
                           ? 'bg-(--fnx-accent)'
                           : 'bg-[var(--fnx-border-hover)] group-hover:bg-(--fnx-accent)'
                     }`}
                  />
               </div>
            </div>
         )}

         {/* Bottom Strip + Bottom & Corner Resize Handles */}
         {bottomStripH > 0 && (
            <div
               data-hud-region="passive"
               data-hud-radius="0"
               style={{
                  left: `${areaLeft}px`,
                  top: `${bottomStripTop}px`,
                  width: `${pageW}px`,
                  height: `${bottomStripH}px`,
                  ...dotBgStyle(0, topStripH + frameH),
               }}
               className="fixed z-30 select-none"
            >
               <div
                  style={{ left: `${frameOffX}px`, width: `${frameW}px` }}
                  className="pointer-events-none absolute top-0 h-px bg-[var(--fnx-border-hover)]"
               />
               <div
                  onPointerDown={(e) => startResizeDrag('bottom', e)}
                  title={translate(zh, 'hud.responsive.drag_resize_height')}
                  style={{ left: `${frameOffX}px`, width: `${frameW}px` }}
                  className={`group absolute top-0 flex h-3.5 cursor-ns-resize items-center justify-center transition-colors ${
                     dragging === 'bottom'
                        ? 'bg-(--fnx-accent)/20'
                        : 'hover:bg-(--fnx-accent)/12'
                  }`}
               >
                  <span
                     className={`h-1 w-12 rounded-full transition-colors ${
                        dragging === 'bottom'
                           ? 'bg-(--fnx-accent)'
                           : 'bg-[var(--fnx-border-hover)] group-hover:bg-(--fnx-accent)'
                     }`}
                  />
               </div>
               <div
                  onPointerDown={(e) => startResizeDrag('corner', e)}
                  title={translate(zh, 'hud.responsive.drag_resize_both')}
                  style={{ left: `${frameOffX + frameW - 2}px` }}
                  className={`group absolute top-0 flex h-4 w-4 cursor-nwse-resize items-center justify-center rounded-br-sm transition-colors ${
                     dragging === 'corner'
                        ? 'bg-(--fnx-accent)/25'
                        : 'hover:bg-(--fnx-accent)/15'
                  }`}
               >
                  <span
                     className={`h-2 w-2 rounded-xs border-r-2 border-b-2 transition-colors ${
                        dragging === 'corner'
                           ? 'border-(--fnx-accent)'
                           : 'border-[var(--fnx-border-hover)] group-hover:border-(--fnx-accent)'
                     }`}
                  />
               </div>
               {dragging && bottomStripH >= 22 && (
                  <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 rounded-full border border-[var(--fnx-border-hover)] bg-(--fnx-panel) px-2.5 py-0.5 font-mono text-[10.5px] tabular-nums text-(--fnx-fg) shadow-lg">
                     {rw} × {rh} · {effPct}% · {bpTag.toUpperCase()}
                  </div>
               )}
            </div>
         )}
      </>
   );
};
