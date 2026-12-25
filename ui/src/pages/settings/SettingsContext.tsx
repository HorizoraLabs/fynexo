import React, { createContext, useContext, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Button, Input, SettingRow } from '@/components/Primitives';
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

const SECTION_SUBTITLE_KEYS = {
   'sec-general': 'settings.subtitles.general',
   'sec-account': 'settings.subtitles.account',
   'sec-search': 'settings.subtitles.search',
   'sec-appearance': 'settings.appearance.appearance_shell_subtitle',
   'sec-bookmarks': 'settings.subtitles.start_page',
   'sec-privacy': 'settings.subtitles.privacy',
   'sec-rules': 'settings.subtitles.shield',
   'sec-passwords': 'settings.subtitles.passwords',
   'sec-performance': 'settings.subtitles.performance',
   'sec-extensions': 'settings.subtitles.extensions',
   'sec-shortcuts': 'settings.keybinds.subtitle',
   'sec-modes': 'settings.subtitles.modes',
   'sec-styles': 'settings.subtitles.studio',
} as const satisfies Record<SectionId, Parameters<typeof translate>[1]>;

export const SectionHeader: React.FC<{
   title: string;
   subtitle?: React.ReactNode;
   badge?: React.ReactNode;
   actions?: React.ReactNode;
}> = ({ title, subtitle, badge, actions }) => {
   const { activeSection, zh } = useSettings();
   const resolvedSubtitle =
      subtitle !== undefined
         ? subtitle
         : translate(zh, SECTION_SUBTITLE_KEYS[activeSection]);

   return (
      <div
         data-fnx="section-header"
         className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-(--fnx-hairline) pb-4 [&+[data-fnx='group-label']]:mt-0"
      >
         <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
               <h1 className="text-[21px] font-semibold tracking-[-0.02em] text-(--fnx-fg)">
                  {title}
               </h1>
               {badge && (
                  <span className="rounded-full border border-(--fnx-hairline) bg-(--fnx-panel) px-2.5 py-0.5 font-mono text-[11px] font-medium text-(--fnx-secondary)">
                     {badge}
                  </span>
               )}
            </div>
            {resolvedSubtitle && (
               <p className="mt-1 text-[13px] leading-relaxed text-(--fnx-muted)">
                  {resolvedSubtitle}
               </p>
            )}
         </div>
         {actions && (
            <div className="flex shrink-0 flex-wrap items-center gap-2 pt-0.5">
               {actions}
            </div>
         )}
      </div>
   );
};

export const GroupLabel: React.FC<{
   children: React.ReactNode;
   right?: React.ReactNode;
}> = ({ children, right }) => (
   <div
      data-fnx="group-label"
      className="mt-7 mb-2.5 flex items-center justify-between gap-2 first:mt-0"
   >
      <span className="text-[12px] font-medium text-(--fnx-muted)">
         {children}
      </span>
      {right && (
         <span className="text-[11.5px] text-(--fnx-muted)/85">{right}</span>
      )}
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
            : 'rounded-[10px] border border-(--fnx-hairline) bg-(--fnx-panel)/88 px-4 [&>*:last-child]:border-b-0'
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
      <div className="inline-flex max-w-full overflow-x-auto rounded-lg border border-(--fnx-hairline) bg-(--fnx-surface) p-[3px]">
         {options.map((opt) => {
            const active = opt.value === value;
            return (
               <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChange(opt.value)}
                  className={`cursor-pointer whitespace-nowrap rounded-[6px] px-3 py-1 text-[12px] font-medium transition-colors ${
                     active
                        ? 'bg-(--fnx-elevated) text-(--fnx-fg) shadow-[inset_0_1px_0_color-mix(in_srgb,var(--fnx-fg)_8%,transparent)]'
                        : 'text-(--fnx-muted) hover:text-(--fnx-fg)'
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
         className={`mt-6 overflow-hidden rounded-[10px] border border-(--fnx-hairline) bg-(--fnx-panel)/88 ${className}`}
      >
         <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-(--fnx-elevated)/60"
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

export interface FooterActionRow {
   id: string;
   label: string;
   hint?: string;
   danger?: boolean;
   actions: React.ReactNode;
}

export const SectionFooterActions: React.FC<{
   title?: string;
   rows: FooterActionRow[];
}> = ({ title, rows }) => {
   const { zh } = useSettings();
   if (rows.length === 0) return null;
   return (
      <div className="mt-8">
         <GroupLabel>
            {title || translate(zh, 'settings.footer.data_and_reset')}
         </GroupLabel>
         <SettingCard>
            {rows.map((row) => (
               <SettingRow
                  key={row.id}
                  label={
                     <span
                        className={
                           row.danger ? 'text-(--fnx-danger)' : undefined
                        }
                     >
                        {row.label}
                     </span>
                  }
                  hint={row.hint}
               >
                  <div className="flex flex-wrap items-center gap-2">
                     {row.actions}
                  </div>
               </SettingRow>
            ))}
         </SettingCard>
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
