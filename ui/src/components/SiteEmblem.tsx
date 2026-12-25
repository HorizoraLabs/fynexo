import React, { useEffect, useState } from 'react';
import { safeParsedUrl } from '@/lib/ipc';
import { BrandMark } from './BrandMark';

let googleFaviconFails = 0;
let googleFaviconBlocked = false;

const MONO_PALETTE = [
   '#7A88F7',
   '#38BDF8',
   '#34D399',
   '#F472B6',
   '#FB923C',
   '#A78BFA',
];

function monogramOf(url: string, title?: string): string {
   try {
      const h = new URL(url).hostname.replace(/^(www|m)\./, '');
      if (h) return h.charAt(0).toUpperCase();
   } catch {
      // ignore
   }
   const t = (title || '').trim();
   return t ? t.charAt(0).toUpperCase() : '•';
}

function monogramColor(url: string): string {
   let h = 0;
   for (let i = 0; i < url.length; i++) {
      h = ((h << 5) - h + url.charCodeAt(i)) | 0;
   }
   return MONO_PALETTE[Math.abs(h) % MONO_PALETTE.length];
}

function BrandSvg({
   host,
   url,
   size,
}: {
   host: string;
   url: string;
   size: number;
}) {
   if (url.startsWith('fynexo://')) {
      const route = url
         .slice('fynexo://'.length)
         .split(/[?#\/]/)[0]
         .toLowerCase();
      if (route === 'settings') {
         return (
            <svg
               width={size}
               height={size}
               viewBox="0 0 16 16"
               fill="none"
               stroke="var(--fnx-secondary)"
               strokeWidth="1.35"
               strokeLinecap="round"
               strokeLinejoin="round"
               aria-hidden="true"
            >
               <circle cx="8" cy="8" r="2.2" />
               <path d="M12.9 9.8a1.1 1.1 0 0 0 .22 1.21l.04.04a1.33 1.33 0 1 1-1.88 1.88l-.04-.04a1.1 1.1 0 0 0-1.21-.22 1.1 1.1 0 0 0-.67 1.01v.12a1.33 1.33 0 1 1-2.66 0v-.06a1.1 1.1 0 0 0-.72-1.01 1.1 1.1 0 0 0-1.21.22l-.04.04a1.33 1.33 0 1 1-1.88-1.88l.04-.04a1.1 1.1 0 0 0 .22-1.21 1.1 1.1 0 0 0-1.01-.67h-.12a1.33 1.33 0 1 1 0-2.66h.06a1.1 1.1 0 0 0 1.01-.72 1.1 1.1 0 0 0-.22-1.21l-.04-.04a1.33 1.33 0 1 1 1.88-1.88l.04.04a1.1 1.1 0 0 0 1.21.22h.05a1.1 1.1 0 0 0 .67-1.01v-.12a1.33 1.33 0 1 1 2.66 0v.06a1.1 1.1 0 0 0 .67 1.01 1.1 1.1 0 0 0 1.21-.22l.04-.04a1.33 1.33 0 1 1 1.88 1.88l-.04.04a1.1 1.1 0 0 0-.22 1.21v.05a1.1 1.1 0 0 0 1.01.67h.12a1.33 1.33 0 1 1 0 2.66h-.06a1.1 1.1 0 0 0-1.01.67Z" />
            </svg>
         );
      }
      if (route === 'bookmarks') {
         return (
            <svg
               width={size}
               height={size}
               viewBox="0 0 16 16"
               fill="none"
               stroke="var(--fnx-accent)"
               strokeWidth="1.4"
               strokeLinecap="round"
               strokeLinejoin="round"
               aria-hidden="true"
            >
               <path d="M8 2.1l1.82 3.69 4.08.6-2.95 2.87.7 4.06L8 11.4l-3.65 1.92.7-4.06L2.1 6.39l4.08-.6L8 2.1Z" />
            </svg>
         );
      }
      if (route === 'history') {
         return (
            <svg
               width={size}
               height={size}
               viewBox="0 0 16 16"
               fill="none"
               stroke="var(--fnx-secondary)"
               strokeWidth="1.4"
               strokeLinecap="round"
               strokeLinejoin="round"
               aria-hidden="true"
            >
               <circle cx="8" cy="8" r="5.6" />
               <path d="M8 4.8V8l2.2 1.4" />
            </svg>
         );
      }
      if (route === 'notes') {
         return (
            <svg
               width={size}
               height={size}
               viewBox="0 0 16 16"
               fill="none"
               stroke="var(--fnx-accent)"
               strokeWidth="1.4"
               strokeLinecap="round"
               strokeLinejoin="round"
               aria-hidden="true"
            >
               <rect x="3" y="2.2" width="10" height="11.6" rx="1.8" />
               <path d="M5.5 5.6h5" />
               <path d="M5.5 8.4h5" />
               <path d="M5.5 11.2h3" />
            </svg>
         );
      }
      if (route === 'downloads') {
         return (
            <svg
               width={size}
               height={size}
               viewBox="0 0 16 16"
               fill="none"
               stroke="var(--fnx-secondary)"
               strokeWidth="1.4"
               strokeLinecap="round"
               strokeLinejoin="round"
               aria-hidden="true"
            >
               <path d="M8 2.4v7.2M5.2 7.1L8 9.9l2.8-2.8M2.8 12.6h10.4" />
            </svg>
         );
      }
      if (route === 'blocked') {
         return (
            <svg
               width={size}
               height={size}
               viewBox="0 0 16 16"
               fill="none"
               stroke="var(--fnx-danger)"
               strokeWidth="1.4"
               strokeLinecap="round"
               strokeLinejoin="round"
               aria-hidden="true"
            >
               <path d="M8 1.9L2.8 4.1v3.7c0 3.2 2.2 5.4 5.2 6.3 3-.9 5.2-3.1 5.2-6.3V4.1L8 1.9Z" />
               <path d="M8 5.5v3M8 10.6h.01" />
            </svg>
         );
      }
      return <BrandMark size={size} />;
   }
   const h = host.toLowerCase();
   if (
      h === 'localhost' ||
      h === '127.0.0.1' ||
      h === '0.0.0.0' ||
      h === '[::1]' ||
      h === '::1' ||
      h.endsWith('.localhost')
   ) {
      return (
         <svg
            width={size}
            height={size}
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-(--fnx-secondary)"
            aria-hidden="true"
         >
            <path d="M3.2 5.2L6.4 8l-3.2 2.8" />
            <path d="M8.4 11h4.4" />
         </svg>
      );
   }
   if (h === 'vercel.com' || h.endsWith('.vercel.com')) {
      return (
         <svg
            width={size}
            height={size}
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinejoin="round"
            className="text-(--fnx-fg)"
            aria-hidden="true"
         >
            <path d="M8 2.6L13.6 12.6H2.4L8 2.6Z" />
         </svg>
      );
   }
   if (h === 'supabase.com' || h.endsWith('.supabase.com')) {
      return (
         <svg
            width={size}
            height={size}
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.35"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-(--fnx-secondary)"
            aria-hidden="true"
         >
            <ellipse cx="8" cy="4.2" rx="4.6" ry="1.8" />
            <path d="M3.4 4.2v7.6c0 1 2.06 1.8 4.6 1.8s4.6-.8 4.6-1.8V4.2" />
            <path d="M3.4 8c0 1 2.06 1.8 4.6 1.8s4.6-.8 4.6-1.8" />
         </svg>
      );
   }
   if (h.includes('stackoverflow.com')) {
      return (
         <svg
            width={size}
            height={size}
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.35"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-(--fnx-secondary)"
            aria-hidden="true"
         >
            <path d="M8 2.4L2.6 5.4 8 8.4l5.4-3L8 2.4Z" />
            <path d="M2.6 8.2L8 11.2l5.4-3" />
            <path d="M2.6 10.8L8 13.8l5.4-3" />
         </svg>
      );
   }
   if (h === 'chatgpt.com' || h.endsWith('.chatgpt.com') || h === 'openai.com' || h.endsWith('.openai.com')) {
      return (
         <svg
            width={size}
            height={size}
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.35"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-(--fnx-secondary)"
            aria-hidden="true"
         >
            <path d="M8 2.1l1.25 3.65L12.9 7 9.25 8.25 8 11.9 6.75 8.25 3.1 7l3.65-1.25L8 2.1Z" />
            <path d="M12.5 11.2l.55 1.45 1.45.55-1.45.55-.55 1.45-.55-1.45-1.45-.55 1.45-.55.55-1.45Z" />
         </svg>
      );
   }
   if (h === 'figma.com' || h.endsWith('.figma.com')) {
      return (
         <svg
            width={size}
            height={size}
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-(--fnx-secondary)"
            aria-hidden="true"
         >
            <path d="M6.2 2.2h1.8v3.6H6.2a1.8 1.8 0 0 1 0-3.6Z" />
            <path d="M8 2.2h1.8a1.8 1.8 0 0 1 0 3.6H8V2.2Z" />
            <path d="M6.2 5.8H8v3.6H6.2a1.8 1.8 0 0 1 0-3.6Z" />
            <circle cx="9.8" cy="7.6" r="1.8" />
            <path d="M6.2 9.4H8v1.8a1.8 1.8 0 1 1-1.8-1.8Z" />
         </svg>
      );
   }
   if (h === 'developer.mozilla.org') {
      return (
         <svg
            width={size}
            height={size}
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.35"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-(--fnx-secondary)"
            aria-hidden="true"
         >
            <path d="M2.5 3.6h4.1a1.4 1.4 0 0 1 1.4 1.4v8.2a1.2 1.2 0 0 0-1.2-1.2H2.5V3.6Z" />
            <path d="M13.5 3.6H9.4A1.4 1.4 0 0 0 8 5v8.2A1.2 1.2 0 0 1 9.2 12h4.3V3.6Z" />
         </svg>
      );
   }
   if (h.includes('youtube.com') || h === 'youtu.be') {
      return (
         <svg
            width={size}
            height={size}
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
         >
            <rect
               x="1.5"
               y="3.2"
               width="13"
               height="9.6"
               rx="2.8"
               fill="#FF0033"
            />
            <path d="M6.6 5.9v4.2L10.3 8z" fill="#FFFFFF" />
         </svg>
      );
   }
   if (h.includes('github.com')) {
      return (
         <svg
            width={size}
            height={size}
            viewBox="0 0 16 16"
            fill="currentColor"
            className="text-(--fnx-fg)"
            aria-hidden="true"
         >
            <path d="M8 1.6a6.4 6.4 0 0 0-2.02 12.47c.32.06.44-.14.44-.31v-1.1c-1.78.39-2.16-.86-2.16-.86-.29-.74-.71-.94-.71-.94-.58-.4.04-.39.04-.39.64.05.98.66.98.66.57.98 1.5.7 1.87.53.06-.41.22-.7.4-.86-1.42-.16-2.92-.71-2.92-3.16 0-.7.25-1.27.66-1.72-.07-.16-.29-.81.06-1.69 0 0 .54-.17 1.76.66a6.1 6.1 0 0 1 3.2 0c1.22-.83 1.76-.66 1.76-.66.35.88.13 1.53.06 1.69.41.45.66 1.02.66 1.72 0 2.46-1.5 3-2.93 3.15.23.2.43.59.43 1.19v1.77c0 .17.11.37.44.31A6.4 6.4 0 0 0 8 1.6Z" />
         </svg>
      );
   }
   if (h === 'x.com' || h.endsWith('.x.com') || h.includes('twitter.com')) {
      return (
         <svg
            width={size}
            height={size}
            viewBox="0 0 16 16"
            fill="currentColor"
            className="text-(--fnx-fg)"
            aria-hidden="true"
         >
            <path d="M9.5 6.9 14 1.8h-1.1L9 6.2 5.9 1.8H2.2l4.7 6.8L2.2 14h1.1l4.1-4.7 3.3 4.7h3.7L9.5 6.9Zm-1.5 1.7-.5-.7L3.7 2.6h1.6l3.1 4.4.5.7 4 5.6h-1.6L8 8.6Z" />
         </svg>
      );
   }
   if (
      h === 'google.com' ||
      h.startsWith('google.') ||
      h.includes('.google.')
   ) {
      return (
         <svg
            width={size}
            height={size}
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
         >
            <path
               d="M14.2 8.15c0-.46-.04-.9-.12-1.32H8v2.5h3.48a2.98 2.98 0 0 1-1.29 1.95v1.62h2.08c1.22-1.12 1.93-2.77 1.93-4.75Z"
               fill="#4285F4"
            />
            <path
               d="M8 14.5c1.74 0 3.2-.58 4.27-1.56l-2.08-1.62c-.58.39-1.32.62-2.19.62-1.68 0-3.11-1.14-3.62-2.67H2.23v1.67A6.49 6.49 0 0 0 8 14.5Z"
               fill="#34A853"
            />
            <path
               d="M4.38 9.27A3.9 3.9 0 0 1 4.18 8c0-.44.08-.87.2-1.27V5.06H2.23A6.49 6.49 0 0 0 1.5 8c0 1.05.25 2.04.73 2.94l2.15-1.67Z"
               fill="#FBBC05"
            />
            <path
               d="M8 4.06c.95 0 1.8.33 2.47.97l1.85-1.85C11.19 2.13 9.74 1.5 8 1.5a6.49 6.49 0 0 0-5.77 3.56l2.15 1.67C4.89 5.2 6.32 4.06 8 4.06Z"
               fill="#EA4335"
            />
         </svg>
      );
   }
   if (h.includes('wikipedia.org')) {
      return (
         <svg
            width={size}
            height={size}
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
         >
            <rect
               x="1.5"
               y="1.5"
               width="13"
               height="13"
               rx="3.5"
               fill="#E4E4E7"
            />
            <path
               d="M3.8 5h1.5l1.6 4.4L8.2 6l1.3 3.4L11.1 5h1.4l-2.2 6.2H9L8 8.3 7 11.2H5.7z"
               fill="#18181B"
            />
         </svg>
      );
   }
   if (h.includes('bilibili.com')) {
      return (
         <svg
            width={size}
            height={size}
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
         >
            <path
               d="M5 2.5L6.8 4.2M11 2.5L9.2 4.2"
               stroke="#00AEEC"
               strokeWidth="1.4"
               strokeLinecap="round"
            />
            <rect
               x="2.2"
               y="4.3"
               width="11.6"
               height="8.6"
               rx="2.2"
               stroke="#00AEEC"
               strokeWidth="1.4"
            />
            <circle cx="6" cy="8.5" r="0.9" fill="#00AEEC" />
            <circle cx="10" cy="8.5" r="0.9" fill="#00AEEC" />
         </svg>
      );
   }
   return null;
}

function hasBuiltinBrand(host: string, url: string): boolean {
   if (url.startsWith('fynexo://')) return true;
   const h = host.toLowerCase();
   return (
      h === 'localhost' ||
      h === '127.0.0.1' ||
      h === '0.0.0.0' ||
      h === '[::1]' ||
      h === '::1' ||
      h.endsWith('.localhost') ||
      h === 'vercel.com' ||
      h.endsWith('.vercel.com') ||
      h === 'supabase.com' ||
      h.endsWith('.supabase.com') ||
      h.includes('stackoverflow.com') ||
      h === 'chatgpt.com' ||
      h.endsWith('.chatgpt.com') ||
      h === 'openai.com' ||
      h.endsWith('.openai.com') ||
      h === 'figma.com' ||
      h.endsWith('.figma.com') ||
      h === 'developer.mozilla.org' ||
      h.includes('youtube.com') ||
      h === 'youtu.be' ||
      h.includes('github.com') ||
      h === 'x.com' ||
      h.endsWith('.x.com') ||
      h.includes('twitter.com') ||
      h === 'google.com' ||
      h.startsWith('google.') ||
      h.includes('.google.') ||
      h.includes('wikipedia.org') ||
      h.includes('bilibili.com')
   );
}

export interface SiteEmblemProps {
   url: string;
   title?: string;
   incognito?: boolean;
   iconStyle?: 'favicon' | 'monogram' | 'minimal' | string;
   size?: 'sm' | 'md' | 'lg';
   bare?: boolean;
   className?: string;
}

export const SiteEmblem: React.FC<SiteEmblemProps> = ({
   url,
   title,
   incognito = false,
   iconStyle = 'favicon',
   size = 'md',
   bare = false,
   className = '',
}) => {
   const parsed = safeParsedUrl(url);
   const host = parsed ? parsed.hostname.replace(/^www\./, '') : '';
   const isBrand = hasBuiltinBrand(host, url);
   const wantRemoteFavicon =
      iconStyle === 'favicon' &&
      !isBrand &&
      !incognito &&
      !!parsed &&
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      !!parsed.hostname;

   const [imgSrc, setImgSrc] = useState<string>('');
   const [imgReady, setImgReady] = useState(false);

   useEffect(() => {
      setImgReady(false);
      if (!wantRemoteFavicon || !parsed) {
         setImgSrc('');
         return;
      }
      const googleSrc = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(parsed.hostname)}&sz=64`;
      const directSrc = `${parsed.origin}/favicon.ico`;
      setImgSrc(googleFaviconBlocked ? directSrc : googleSrc);
   }, [url, wantRemoteFavicon]);

   const boxCls =
      size === 'lg'
         ? 'w-12 h-12 rounded-(--r-lg) text-[17px]'
         : size === 'sm'
           ? bare
              ? 'w-5 h-5 rounded-(--r-xs) text-[11px]'
              : 'w-7 h-7 rounded-(--r-sm) text-[12px]'
           : bare
             ? 'w-5 h-5 rounded-(--r-xs) text-[13px]'
             : 'w-9 h-9 rounded-(--r-md) text-[14px]';
   const svgPx = size === 'lg' ? 22 : size === 'sm' ? 14 : 16;
   const imgCls =
      size === 'lg'
         ? 'w-[22px] h-[22px]'
         : size === 'sm'
           ? 'w-3.5 h-3.5'
           : 'w-4 h-4';

   const surfaceCls = bare
      ? 'bg-transparent'
      : iconStyle === 'minimal'
        ? 'bg-transparent border border-(--fnx-hairline-hover)'
        : 'bg-(--fnx-surface) border border-(--fnx-hairline)';

   return (
      <span
         className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden font-semibold select-none ${boxCls} ${surfaceCls} ${className}`}
      >
         {iconStyle !== 'monogram' && isBrand ? (
            <BrandSvg host={host} url={url} size={svgPx} />
         ) : (
            <span
               className={`transition-opacity duration-150 ${imgReady ? 'opacity-0' : 'opacity-100'}`}
               style={{
                  color:
                     iconStyle === 'minimal'
                        ? 'var(--fnx-secondary)'
                        : monogramColor(url),
               }}
            >
               {monogramOf(url, title)}
            </span>
         )}
         {imgSrc && (
            <img
               src={imgSrc}
               alt=""
               loading="lazy"
               decoding="async"
               referrerPolicy="no-referrer"
               className={`absolute ${imgCls} object-contain transition-opacity duration-150 ${imgReady ? 'opacity-100' : 'opacity-0'}`}
               onLoad={(e) => {
                  const img = e.currentTarget;
                  if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                     setImgReady(true);
                  }
               }}
               onError={() => {
                  if (parsed && imgSrc.includes('google.com/s2/favicons')) {
                     googleFaviconFails += 1;
                     if (googleFaviconFails >= 2) googleFaviconBlocked = true;
                     setImgSrc(`${parsed.origin}/favicon.ico`);
                  } else {
                     setImgSrc('');
                     setImgReady(false);
                  }
               }}
            />
         )}
      </span>
   );
};
