import React, { useCallback, useEffect, useRef, useState } from 'react';

export type ButtonVariant = 'default' | 'primary' | 'danger' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
   variant?: ButtonVariant;
   size?: ButtonSize;
   active?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
   variant = 'default',
   size = 'md',
   active = false,
   className = '',
   type = 'button',
   ...rest
}) => {
   const sizeCls =
      size === 'sm'
         ? 'h-[var(--ctrl-sm)] px-2.5 text-[var(--t-xs)] rounded-[var(--r-sm)] gap-1.5'
         : size === 'lg'
           ? 'h-[var(--ctrl-lg)] px-4 text-[var(--t-md)] rounded-[var(--r-md)] gap-2'
           : 'h-[var(--ctrl-md)] px-3 text-[var(--t-xs)] rounded-[var(--r-md)] gap-1.5';

   const variantCls =
      variant === 'primary'
         ? 'border border-(--fnx-accent) bg-(--fnx-accent) text-[var(--fnx-on-accent)] hover:opacity-90 font-semibold'
         : variant === 'danger'
           ? 'border border-[color-mix(in_srgb,var(--fnx-danger)_38%,var(--fnx-hairline))] bg-[color-mix(in_srgb,var(--fnx-danger)_10%,transparent)] text-[var(--fnx-danger)] hover:bg-[color-mix(in_srgb,var(--fnx-danger)_18%,transparent)] font-medium'
           : variant === 'ghost'
             ? 'border border-transparent bg-transparent text-(--fnx-secondary) hover:bg-[var(--fnx-hover)] hover:text-(--fnx-fg) font-medium'
             : active
               ? 'border border-(--fnx-accent) bg-[var(--fnx-accent-soft)] text-(--fnx-fg) font-medium'
               : 'border border-[var(--fnx-hairline)] bg-(--fnx-surface) text-(--fnx-secondary) hover:border-[var(--fnx-hairline-hover)] hover:bg-[var(--fnx-hover)] hover:text-(--fnx-fg) font-medium';

   return (
      <button
         type={type}
         className={`inline-flex items-center justify-center whitespace-nowrap cursor-pointer transition-colors duration-150 disabled:opacity-45 disabled:cursor-not-allowed select-none ${sizeCls} ${variantCls} ${className}`}
         {...rest}
      />
   );
};

export interface SwitchProps {
   checked: boolean;
   onChange: (next: boolean) => void;
   disabled?: boolean;
   ariaLabel?: string;
   id?: string;
}

export const Switch: React.FC<SwitchProps> = ({
   checked,
   onChange,
   disabled = false,
   ariaLabel,
   id,
}) => (
   <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5.5 w-9.5 shrink-0 items-center rounded-full border transition-colors duration-150 cursor-pointer disabled:opacity-45 ${
         checked
            ? 'border-(--fnx-accent) bg-(--fnx-accent)'
            : 'border-[var(--fnx-hairline-hover)] bg-[var(--fnx-elevated)]'
      }`}
   >
      <span
         className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform duration-150 ${
            checked ? 'translate-x-[18px]' : 'translate-x-[2px]'
         }`}
      />
   </button>
);

export const Input = React.forwardRef<
   HTMLInputElement,
   React.InputHTMLAttributes<HTMLInputElement>
>(({ className = '', ...rest }, ref) => (
   <input
      ref={ref}
      className={`h-[var(--ctrl-md)] w-full rounded-[var(--r-md)] border border-[var(--fnx-hairline)] bg-(--fnx-surface) px-3 text-[var(--t-sm)] text-(--fnx-fg) placeholder:text-(--fnx-muted) outline-none transition-colors focus:border-(--fnx-accent) ${className}`}
      {...rest}
   />
));
Input.displayName = 'Input';

export const Select: React.FC<
   React.SelectHTMLAttributes<HTMLSelectElement>
> = ({ className = '', children, ...rest }) => (
   <select
      className={`h-[var(--ctrl-md)] rounded-[var(--r-md)] border border-[var(--fnx-hairline)] bg-(--fnx-surface) px-2.5 text-[var(--t-sm)] text-(--fnx-fg) outline-none transition-colors focus:border-(--fnx-accent) cursor-pointer ${className}`}
      {...rest}
   >
      {children}
   </select>
);

export function useToast() {
   const [message, setMessage] = useState('');
   const [visible, setVisible] = useState(false);
   const timerRef = useRef<number | null>(null);

   const showToast = useCallback((msg: string) => {
      setMessage(msg);
      setVisible(true);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
         setVisible(false);
         timerRef.current = null;
      }, 2600);
   }, []);

   useEffect(() => {
      return () => {
         if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      };
   }, []);

   return { message, visible, showToast };
}

export const ToastBanner: React.FC<{ message: string; visible: boolean }> = ({
   message,
   visible,
}) => (
   <div
      role="status"
      aria-live="polite"
      data-fnx="toast"
      className={`fixed bottom-5 right-5 z-50 max-w-sm rounded-[var(--r-md)] border border-[var(--fnx-hairline-hover)] bg-(--fnx-panel) px-3.5 py-2 text-[var(--t-xs)] font-medium text-(--fnx-fg) shadow-lg transition-all duration-150 pointer-events-none ${
         visible ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'
      }`}
   >
      {message}
   </div>
);

export const SettingRow: React.FC<{
   label: React.ReactNode;
   hint?: React.ReactNode;
   control?: React.ReactNode;
   children?: React.ReactNode;
   alignTop?: boolean;
   className?: string;
}> = ({ label, hint, control, children, alignTop = false, className = '' }) => (
   <div
      className={`flex flex-col sm:flex-row ${
         alignTop ? 'sm:items-start' : 'sm:items-center'
      } justify-between gap-3 py-3.5 border-b border-[var(--fnx-divider)] last:border-b-0 ${className}`}
   >
      <div className="min-w-0 flex-1 pr-2">
         <div className="text-[var(--t-sm)] font-medium text-(--fnx-fg)">
            {label}
         </div>
         {hint && (
            <div className="mt-0.5 text-[var(--t-xs)] leading-relaxed text-(--fnx-muted)">
               {hint}
            </div>
         )}
      </div>
      <div className="shrink-0 flex items-center gap-2">
         {control ?? children}
      </div>
   </div>
);
