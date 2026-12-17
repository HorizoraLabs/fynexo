import en from '@/locales/en.json';
import zh from '@/locales/zh.json';

export type LocaleKey = keyof typeof en;

const EN_DICT: Record<string, string> = en;
const ZH_DICT: Record<string, string> = zh;

export function translate(
   isZh: boolean,
   key: LocaleKey,
   params?: Record<string, string | number | null | undefined>,
): string {
   const raw = (isZh ? ZH_DICT[key] : EN_DICT[key]) ?? EN_DICT[key] ?? key;
   if (!params) return raw;
   return raw.replace(/\{(\w+)\}/g, (_, k: string) =>
      params[k] !== undefined && params[k] !== null ? String(params[k]) : '',
   );
}

export function createTranslator(isZh: boolean) {
   return (
      key: LocaleKey,
      params?: Record<string, string | number | null | undefined>,
   ): string => translate(isZh, key, params);
}
