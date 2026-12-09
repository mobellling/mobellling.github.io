import { getPermalink, getAsset } from './utils/permalinks';
import { DEFAULT_LOCALE, type Locale } from './i18n/config';
import { getLocalizedPath, useTranslations } from './i18n/utils';

export function getHeaderData(locale: Locale = DEFAULT_LOCALE) {
  const t = useTranslations(locale);

  return {
    links: [
      {
        text: t('nav.home'),
        href: getLocalizedPath('/', locale),
      },
      {
        text: t('nav.moments'),
        href: getLocalizedPath('/moments/', locale),
      },
      {
        text: t('nav.blog'),
        href: getLocalizedPath('/blog/', locale),
      },
      {
        text: t('nav.search'),
        href: getLocalizedPath('/search/', locale),
      },
      {
        text: t('nav.other'),
        links: [
          {
            text: t('nav.friends'),
            href: getLocalizedPath('/other/friends/', locale),
          },
          {
            text: t('nav.changelog'),
            href: getLocalizedPath('/other/changelog/', locale),
          },
          {
            text: t('nav.archive'),
            href: getLocalizedPath('/other/archive/', locale),
          },
        ],
      },
    ],
  };
}

export function getFooterData(locale: Locale = DEFAULT_LOCALE) {
  const t = useTranslations(locale);

  return {
    links: [
      {
        title: t('footer.friends'),
        target: '_blank',
        links: [
          { text: '哔哩哔哩', href: 'https://www.bilibili.com' },
          { text: 'Github', href: getPermalink('https://github.com') },
          { text: 'Calculus Made Easy', href: getPermalink('https://master-g.github.io/calculus-made-easy-zh/') },
          { text: '遗忘的关系，如残月般', href: 'https://mobellling.github.io/classroom/' },
        ],
      },
      {
        title: t('footer.projects'),
        links: [
          { text: 'Astro Documentation', href: 'https://docs.astro.build/en/getting-started/' },
          { text: 'WebP Converter', href: 'https://wefreestar.com/zh/toolbox/image-to-webp' },
          { text: 'WebP Cropper', href: 'https://imageresizer.com/zh/%E8%A3%81%E5%89%AA-webp' },
          { text: 'Text Line Spacer', href: 'https://uutool.cn/list-new-line' },
          { text: 'DeepSeek API Docs', href: 'https://api-docs.deepseek.com/zh-cn/' },
        ],
      },
      {
        title: t('footer.about'),
        target: '_blank',
        links: [
          { text: 'neonmz', href: 'https://neonmz.github.io/' },
          { text: t('footer.aboutMe'), href: getLocalizedPath('/aboutme/', locale) },
          { text: t('footer.submit'), href: getLocalizedPath('/submit/', locale) },
        ],
      },
    ],
    secondaryLinks: [
      { text: '© Mobell', href: '' },
      { text: 'Privacy Policy', href: getPermalink('/privacy') },
    ],
    socialLinks: [
      { ariaLabel: 'RSS', icon: 'tabler:rss', href: getAsset('/rss.xml') },
      { ariaLabel: 'Github', icon: 'tabler:brand-github', href: 'https://github.com/mobellling/mobellling.github.io' },
    ],
    footNote: `
      Made by <a class="text-blue-600 underline dark:text-muted">Mobell</a> · All rights reserved.
    `,
  };
}

export const headerData = getHeaderData(DEFAULT_LOCALE);
export const footerData = getFooterData(DEFAULT_LOCALE);
