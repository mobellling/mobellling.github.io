import { hasLocaleVariants } from './routes';
import { SITE } from 'astrowind:config';
import { DEFAULT_LOCALE, LOCALE_META, SUPPORTED_LOCALES, isSupportedLocale, type Locale } from './config';
import { translations, type TranslationKey } from './translations';

/**
 * Extract the active locale from a URL or pathname.
 * Default locale (`zh-CN`) has no URL prefix.
 */
export function getLocaleFromUrl(url: URL | string): Locale {
  const pathname = typeof url === 'string' ? url : url.pathname;
  const segments = pathname.split('/').filter(Boolean);
  const first = segments[0];
  if (first && first !== DEFAULT_LOCALE && isSupportedLocale(first)) {
    return first;
  }
  return DEFAULT_LOCALE;
}

/**
 * Resolve a raw `lang` route param (which is `undefined` for default locale).
 */
export function resolveLocaleParam(langParam: string | undefined): Locale {
  if (langParam && isSupportedLocale(langParam)) {
    return langParam;
  }
  return DEFAULT_LOCALE;
}

/**
 * Strip any non-default locale prefix from a pathname, returning the canonical unprefixed path.
 */
export function stripLocalePrefix(pathname: string): string {
  const segments = pathname.split('/').filter(Boolean);
  if (segments.length > 0 && segments[0] !== DEFAULT_LOCALE && isSupportedLocale(segments[0])) {
    const rest = segments.slice(1).join('/');
    return rest ? `/${rest}` : '/';
  }
  return pathname || '/';
}

/**
 * Build a localized internal path for a given locale, respecting `SITE.trailingSlash`.
 */
export function getLocalizedPath(path: string, locale: Locale = DEFAULT_LOCALE): string {
  if (
    !path ||
    path.startsWith('http://') ||
    path.startsWith('https://') ||
    path.startsWith('mailto:') ||
    path.startsWith('#') ||
    path.startsWith('javascript:')
  ) {
    return path;
  }

  const [rawPath, hashPart] = path.split('#');
  const [cleanBase, queryPart] = rawPath.split('?');
  const unprefixed = stripLocalePrefix(cleanBase.startsWith('/') ? cleanBase : `/${cleanBase}`);
  const trimmed = unprefixed.replace(/^\/+|\/+$/g, '');

  const prefix = locale === DEFAULT_LOCALE ? '' : `/${locale}`;
  let result = trimmed ? `${prefix}/${trimmed}` : prefix || '/';

  if (result !== '/' && SITE?.trailingSlash) {
    result = result.endsWith('/') ? result : `${result}/`;
  } else if (locale !== DEFAULT_LOCALE && result === `/${locale}` && SITE?.trailingSlash) {
    result = `/${locale}/`;
  }

  if (queryPart) result += `?${queryPart}`;
  if (hashPart) result += `#${hashPart}`;
  return result;
}

/**
 * Switch the current pathname to another locale while preserving the rest of the path.
 */
export function switchLocalePath(currentPathname: string, targetLocale: Locale): string {
  const unprefixed = stripLocalePrefix(currentPathname);
  return getLocalizedPath(unprefixed, targetLocale);
}

/**
 * Create a translation helper `t(key, params?)` for the given locale.
 */
export function useTranslations(locale: Locale) {
  const dict = translations[locale] ?? translations[DEFAULT_LOCALE];
  const fallback = translations[DEFAULT_LOCALE];

  return function t(key: TranslationKey, params?: Record<string, string | number>): string {
    let text: string = dict[key] ?? fallback[key] ?? key;
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        text = text.replaceAll(`{${k}}`, String(v));
      }
    }
    return text;
  };
}

/**
 * Format a Date according to the active locale.
 */
export function formatLocalizedDate(date: Date | string, locale: Locale): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const meta = LOCALE_META[locale] ?? LOCALE_META[DEFAULT_LOCALE];
  return new Intl.DateTimeFormat(meta.dateLocale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(d);
}

/**
 * Return `hreflang` alternate URL entries for SEO `<link rel="alternate" ...>`.
 */
export function getAlternateLinks(currentPathname: string, siteUrl?: string) {
  const base = siteUrl || SITE?.site || 'https://mobellling.github.io';
  const unprefixed = stripLocalePrefix(currentPathname);

  if (!hasLocaleVariants(unprefixed)) return [];
  return SUPPORTED_LOCALES.map((loc) => {
    const localized = getLocalizedPath(unprefixed, loc);
    return {
      locale: loc,
      hreflang: LOCALE_META[loc].htmlLang,
      href: new URL(localized, base).toString(),
    };
  });
}
