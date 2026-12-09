export const DEFAULT_LOCALE = 'zh-CN' as const;

export const SUPPORTED_LOCALES = ['zh-CN', 'en', 'zh-TW', 'ja', 'fr', 'de', 'ru'] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

export interface LocaleMeta {
  code: Locale;
  label: string;
  shortLabel: string;
  htmlLang: string;
  ogLocale: string;
  dateLocale: string;
  translateCode: string;
  msTranslateCode: string;
}

export const LOCALE_META: Record<Locale, LocaleMeta> = {
  'zh-CN': {
    code: 'zh-CN',
    label: '简体中文',
    shortLabel: '简中',
    htmlLang: 'zh-CN',
    ogLocale: 'zh_CN',
    dateLocale: 'zh-CN',
    translateCode: 'zh-CN',
    msTranslateCode: 'zh-Hans',
  },
  en: {
    code: 'en',
    label: 'English',
    shortLabel: 'EN',
    htmlLang: 'en',
    ogLocale: 'en_US',
    dateLocale: 'en-US',
    translateCode: 'en',
    msTranslateCode: 'en',
  },
  'zh-TW': {
    code: 'zh-TW',
    label: '繁體中文',
    shortLabel: '繁中',
    htmlLang: 'zh-TW',
    ogLocale: 'zh_TW',
    dateLocale: 'zh-TW',
    translateCode: 'zh-TW',
    msTranslateCode: 'zh-Hant',
  },
  ja: {
    code: 'ja',
    label: '日本語',
    shortLabel: '日本語',
    htmlLang: 'ja',
    ogLocale: 'ja_JP',
    dateLocale: 'ja-JP',
    translateCode: 'ja',
    msTranslateCode: 'ja',
  },
  fr: {
    code: 'fr',
    label: 'Français',
    shortLabel: 'FR',
    htmlLang: 'fr',
    ogLocale: 'fr_FR',
    dateLocale: 'fr-FR',
    translateCode: 'fr',
    msTranslateCode: 'fr',
  },
  de: {
    code: 'de',
    label: 'Deutsch',
    shortLabel: 'DE',
    htmlLang: 'de',
    ogLocale: 'de_DE',
    dateLocale: 'de-DE',
    translateCode: 'de',
    msTranslateCode: 'de',
  },
  ru: {
    code: 'ru',
    label: 'Русский',
    shortLabel: 'RU',
    htmlLang: 'ru',
    ogLocale: 'ru_RU',
    dateLocale: 'ru-RU',
    translateCode: 'ru',
    msTranslateCode: 'ru',
  },
};

export const NON_DEFAULT_LOCALES = SUPPORTED_LOCALES.filter((l) => l !== DEFAULT_LOCALE) as Exclude<
  Locale,
  typeof DEFAULT_LOCALE
>[];

export function isSupportedLocale(value: string | undefined | null): value is Locale {
  return typeof value === 'string' && (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

export function getLocaleStaticPaths() {
  return [{ params: { lang: undefined } }, ...NON_DEFAULT_LOCALES.map((lang) => ({ params: { lang } }))];
}
