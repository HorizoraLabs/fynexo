import React, { useEffect, useRef, useState } from 'react';

const REPEAT_INTERVAL_MS = 30 * 60 * 1000; // 30 minutes between automatic passes
const INITIAL_DELAY_MS = 1200; // Brief settle after page finishes loading
const END_HOLD_MS = 1200; // Pause at the end so tail is comfortable to read
const RETURN_MS = 750; // Smooth return back to start
const SCROLL_PX_PER_SEC = 34;

export const TabTitleMarquee: React.FC<{
   text: string;
   active: boolean;
   loading?: boolean;
   tabKey?: string | number;
   className?: string;
}> = ({ text, active, loading = false, tabKey, className = '' }) => {
   const boxRef = useRef<HTMLSpanElement | null>(null);
   const textRef = useRef<HTMLSpanElement | null>(null);
   const [phase, setPhase] = useState<
      'idle' | 'scrolling' | 'holding' | 'returning'
   >('idle');
   const [offset, setOffset] = useState(0);
   const [durationMs, setDurationMs] = useState(0);

   useEffect(() => {
      const timers: number[] = [];
      let raf1 = 0;
      let raf2 = 0;
      let cancelled = false;

      const clearAll = () => {
         for (const id of timers) window.clearTimeout(id);
         timers.length = 0;
         if (raf1) window.cancelAnimationFrame(raf1);
         if (raf2) window.cancelAnimationFrame(raf2);
         raf1 = 0;
         raf2 = 0;
      };

      const schedule = (fn: () => void, ms: number) => {
         const id = window.setTimeout(() => {
            if (!cancelled) fn();
         }, ms);
         timers.push(id);
      };

      setPhase('idle');
      setOffset(0);
      setDurationMs(0);

      if (!active || loading || !text) {
         return () => {
            cancelled = true;
            clearAll();
         };
      }

      const reducedMotion =
         typeof window !== 'undefined' &&
         window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
      if (reducedMotion) {
         return () => {
            cancelled = true;
            clearAll();
         };
      }

      const runPass = () => {
         const box = boxRef.current;
         const inner = textRef.current;
         if (!box || !inner) return;
         const overflow = Math.ceil(inner.scrollWidth - box.clientWidth);
         if (overflow <= 3) return;

         const scrollMs = Math.round(
            Math.min(
               12000,
               Math.max(2400, (overflow / SCROLL_PX_PER_SEC) * 1000),
            ),
         );

         setPhase('scrolling');
         setDurationMs(0);
         setOffset(0);

         raf1 = window.requestAnimationFrame(() => {
            raf2 = window.requestAnimationFrame(() => {
               if (cancelled) return;
               setDurationMs(scrollMs);
               setOffset(overflow);

               schedule(() => {
                  setPhase('holding');
               }, scrollMs);

               schedule(() => {
                  setPhase('returning');
                  setDurationMs(RETURN_MS);
                  setOffset(0);
               }, scrollMs + END_HOLD_MS);

               schedule(
                  () => {
                     setPhase('idle');
                     setDurationMs(0);
                     schedule(runPass, REPEAT_INTERVAL_MS);
                  },
                  scrollMs + END_HOLD_MS + RETURN_MS + 60,
               );
            });
         });
      };

      schedule(runPass, INITIAL_DELAY_MS);

      return () => {
         cancelled = true;
         clearAll();
      };
   }, [active, loading, text, tabKey]);

   const isAnimating = phase !== 'idle';

   return (
      <span
         ref={boxRef}
         className={`min-w-0 flex-1 overflow-hidden ${className}`}
         style={
            isAnimating
               ? {
                    WebkitMaskImage:
                       'linear-gradient(to right, transparent 0px, black 6px, black calc(100% - 10px), transparent 100%)',
                    maskImage:
                       'linear-gradient(to right, transparent 0px, black 6px, black calc(100% - 10px), transparent 100%)',
                 }
               : undefined
         }
      >
         <span
            ref={textRef}
            className={`leading-tight ${
               isAnimating
                  ? 'inline-block whitespace-nowrap will-change-transform'
                  : 'block truncate'
            }`}
            style={
               isAnimating
                  ? {
                       transform: `translate3d(-${offset}px, 0, 0)`,
                       transition:
                          durationMs > 0
                             ? `transform ${durationMs}ms ${
                                  phase === 'returning'
                                     ? 'cubic-bezier(0.22, 1, 0.36, 1)'
                                     : 'linear'
                               }`
                             : 'none',
                    }
                  : undefined
            }
         >
            {text}
         </span>
      </span>
   );
};
