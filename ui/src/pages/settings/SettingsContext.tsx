import React, { createContext, useContext, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Button, Input } from '@/components/Primitives';
import type {
   AdblockConfig,
   AppConfig,
   AutofillProfile,
   BootPayload,
   ComponentStyles,
   DetectedBrowserProfile,
   PerfTelemetry,
   SiteRule,
   VaultEntry,
} from '@/lib/types';
import { translate } from '@/lib/i18n';

export type SectionId =
   | 'sec-account'
   | 'sec-appearance'
   | 'sec-styles'
   | 'sec-general'
   | 'sec-performance'
   | 'sec-modes'
   | 'sec-search'
   | 'sec-bookmarks'
   | 'sec-shortcuts'
   | 'sec-rules'
   | 'sec-passwords'
   | 'sec-privacy'
   | 'sec-extensions';

export interface UpdateCheckState {
   checking?: boolean;
   status?: string;
   current_version?: string;
   latest_version?: string;
   release_url?: string;
   error?: string;
   message?: string;
}

export interface SettingsContextValue {
   payload: BootPayload;
   config: AppConfig;
   styles: ComponentStyles;
   adblock: AdblockConfig;
   siteRules: SiteRule[];
   keybinds: Record<string, string>;
   zh: boolean;
   isMobile: boolean;
   activeSection: SectionId;
   setActiveSection: (id: SectionId) => void;
   showToast: (msg: string) => void;
   updateConfig: (patch: Partial<AppConfig>, toastMsg?: string) => void;
   replaceConfig: (next: AppConfig, toastMsg?: string) => void;
   updateStyles: (
      updater: (prev: ComponentStyles) => ComponentStyles,
      toastMsg?: string,
   ) => void;
   saveAdblock: (next: AdblockConfig, toastMsg?: string) => void;
   saveRules: (next: SiteRule[], toastMsg?: string) => void;
   saveKeybinds: (next: Record<string, string>, toastMsg?: string) => void;
   // Live pushed state
   perfTelemetry: PerfTelemetry | null;
   vaultEntries: VaultEntry[];
   vaultNeverHosts: string[];
   autofillProfiles: AutofillProfile[];
   vaultLoaded: boolean;
   generatedPassword: string;
   clearGeneratedPassword: () => void;
   detectedBrowsers: DetectedBrowserProfile[] | null;
   updateStatus: UpdateCheckState | null;
   setUpdateStatus: (next: UpdateCheckState | null) => void;
   // Biometric guard helper
   withBiometric: (
      purposeZh: string,
      purposeEn: string,
      action: () => void,
   ) => void;
}

export const SettingsContext = createContext<SettingsContextValue | null>(null);

export function useSettings(): SettingsContextValue {
   const ctx = useContext(SettingsContext);
   if (!ctx) throw new Error('useSettings must be used within SettingsContext');
   return ctx;
}

export const SectionHeader: React.FC<{
   title: string;
   badge?: React.ReactNode;
   actions?: React.ReactNode;
}> = ({ title, badge, actions }) => (
   <div
      data-fnx="section-header"
      className="flex flex-wrap items-center justify-between gap-4 pb-6"
   >
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
         <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-(--fnx-fg)">
            {title}
         </h1>
         {badge && (
            <span className="rounded-full border border-(--fnx-hairline) bg-(--fnx-surface) px-2.5 py-0.5 font-mono text-[11px] font-medium text-(--fnx-secondary)">
               {badge}
            </span>
         )}
      </div>
      {actions && (
         <div className="flex flex-wrap items-center gap-1.5">{actions}</div>
      )}
   </div>
);

export const GroupLabel: React.FC<{ children: React.ReactNode }> = ({
   children,
}) => (
   <div
      data-fnx="group-label"
      className="mt-9 mb-2 text-[11.5px] font-semibold uppercase tracking-[0.07em] text-(--fnx-muted) first:mt-0"
   >
      {children}
   </div>
);

export const SettingCard: React.FC<{
   children: React.ReactNode;
   flush?: boolean;
   className?: string;
}> = ({ children, flush = false, className = '' }) => (
   <div
      className={`${
         flush
            ? '[&>*:first-child]:pt-0 [&>*:last-child]:border-b-0 [&>*:last-child]:pb-0'
            : 'border-t border-(--fnx-hairline)'
      } ${className}`}
   >
      {children}
   </div>
);

export const ConfirmButton: React.FC<{
   label: string;
   confirmLabel?: string;
   onConfirm: () => void;
   variant?: 'default' | 'danger' | 'ghost';
   size?: 'sm' | 'md';
   disabled?: boolean;
}> = ({
   label,
   confirmLabel,
   onConfirm,
   variant = 'default',
   size = 'sm',
   disabled,
}) => {
   const [armed, setArmed] = useState(false);
   const timerRef = React.useRef<number | null>(null);
   const { zh } = useSettings();
   React.useEffect(() => {
      return () => {
         if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      };
   }, []);
   return (
      <Button
         size={size}
         variant={armed ? 'danger' : variant}
         disabled={disabled}
         onClick={() => {
            if (!armed) {
               setArmed(true);
               if (timerRef.current !== null) {
                  window.clearTimeout(timerRef.current);
               }
               timerRef.current = window.setTimeout(() => {
                  timerRef.current = null;
                  setArmed(false);
               }, 3200);
            } else {
               if (timerRef.current !== null) {
                  window.clearTimeout(timerRef.current);
                  timerRef.current = null;
               }
               setArmed(false);
               onConfirm();
            }
         }}
      >
         {armed ? confirmLabel || (translate(zh, 'settings.settingscontext.confirm')) : label}
      </Button>
   );
};

export function SegmentedControl<T extends string>({
   value,
   options,
   onChange,
}: {
   value: T;
   options: Array<{ value: T; label: string }>;
   onChange: (val: T) => void;
}) {
   return (
      <div className="inline-flex max-w-full overflow-x-auto rounded-(--r-md) border border-(--fnx-hairline) bg-(--fnx-surface) p-[3px]">
         {options.map((opt) => {
            const active = opt.value === value;
            return (
               <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChange(opt.value)}
                  className={`cursor-pointer whitespace-nowrap rounded-[calc(var(--r-md)-2px)] px-3 py-1 text-[12.5px] font-medium transition-colors ${
                     active
                        ? 'bg-(--fnx-elevated) text-(--fnx-fg) shadow-xs'
                        : 'text-(--fnx-secondary) hover:text-(--fnx-fg)'
                  }`}
               >
                  {opt.label}
               </button>
            );
         })}
      </div>
   );
}

export const DomainTagEditor: React.FC<{
   items: string[];
   placeholder: string;
   addLabel: string;
   emptyText: string;
   disabled?: boolean;
   onAdd: (val: string) => void;
   onRemove: (val: string) => void;
}> = ({
   items,
   placeholder,
   addLabel,
   emptyText,
   disabled,
   onAdd,
   onRemove,
}) => {
   const [draft, setDraft] = useState('');
   const submit = () => {
      const clean = draft
         .trim()
         .toLowerCase()
         .replace(/^https?:\/\//, '')
         .split('/')[0];
      if (!clean) return;
      onAdd(clean);
      setDraft('');
   };
   return (
      <div className="space-y-2.5">
         <div className="flex items-center gap-2">
            <Input
               value={draft}
               onChange={(e) => setDraft(e.target.value)}
               onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                     e.preventDefault();
                     submit();
                  }
               }}
               placeholder={placeholder}
               disabled={disabled}
               className="h-8 flex-1 font-mono text-[12px]"
            />
            <Button
               onClick={submit}
               disabled={disabled || !draft.trim()}
            >
               {addLabel}
            </Button>
         </div>
         {items.length === 0 ? (
            <div className="text-[12px] text-(--fnx-muted)">{emptyText}</div>
         ) : (
            <div className="flex flex-wrap gap-1.5">
               {items.map((dom) => (
                  <span
                     key={dom}
                     className="inline-flex max-w-full items-center gap-1.5 rounded-(--r-sm) border border-(--fnx-hairline) bg-(--fnx-surface) px-2 py-0.5 font-mono text-[11.5px] text-(--fnx-fg)"
                  >
                     <span className="break-all">{dom}</span>
                     {!disabled && (
                        <button
                           type="button"
                           onClick={() => onRemove(dom)}
                           aria-label={`Remove ${dom}`}
                           className="shrink-0 cursor-pointer text-(--fnx-muted) hover:text-(--fnx-danger)"
                        >
                           ×
                        </button>
                     )}
                  </span>
               ))}
            </div>
         )}
      </div>
   );
};

export const DisclosureSection: React.FC<{
   title: React.ReactNode;
   desc?: React.ReactNode;
   badge?: React.ReactNode;
   defaultOpen?: boolean;
   children: React.ReactNode;
   className?: string;
}> = ({
   title,
   desc,
   badge,
   defaultOpen = false,
   children,
   className = '',
}) => {
   const [open, setOpen] = useState(defaultOpen);
   return (
      <div
         data-fnx="disclosure"
         className={`mt-6 overflow-hidden rounded-(--r-lg) border border-(--fnx-hairline) bg-(--fnx-surface)/45 ${className}`}
      >
         <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-(--fnx-hover)"
         >
            <div className="min-w-0 flex-1">
               <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[13.5px] font-medium text-(--fnx-fg)">
                     {title}
                  </span>
                  {badge && (
                     <span className="rounded-full border border-(--fnx-hairline) bg-(--fnx-surface) px-2 py-0.5 font-mono text-[10.5px] text-(--fnx-secondary)">
                        {badge}
                     </span>
                  )}
               </div>
               {desc && (
                  <div className="mt-0.5 text-[12px] text-(--fnx-muted)">
                     {desc}
                  </div>
               )}
            </div>
            <ChevronDown
               className={`h-4 w-4 shrink-0 text-(--fnx-muted) transition-transform duration-150 ${
                  open ? 'rotate-180' : ''
               }`}
            />
         </button>
         {open && (
            <div className="border-t border-(--fnx-hairline) bg-(--fnx-bg)/35 p-4 space-y-4">
               {children}
            </div>
         )}
      </div>
   );
};

export function pickJsonFile(
   onLoad: (text: string, filename: string) => void,
   accept = 'application/json,text/plain',
) {
   const input = document.createElement('input');
   input.type = 'file';
   input.accept = accept;
   input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => onLoad(String(reader.result || ''), file.name);
      reader.readAsText(file);
   };
   input.click();
}
