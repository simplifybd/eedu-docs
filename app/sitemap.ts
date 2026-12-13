import type { MetadataRoute } from 'next';
import { source } from '@/lib/source';
import { siteUrl } from '@/lib/shared';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = source.getPages();

  const urlsBySlug = new Map<string, Partial<Record<string, string>>>();
  for (const page of pages) {
    const key = page.slugs.join('/');
    const languages = urlsBySlug.get(key) ?? {};
    languages[page.locale ?? 'en'] = `${siteUrl}${page.url}`;
    urlsBySlug.set(key, languages);
  }

  return pages.map((page) => {
    const languages = urlsBySlug.get(page.slugs.join('/')) ?? {};
    return {
      url: `${siteUrl}${page.url}`,
      changeFrequency: 'weekly',
      priority: page.slugs.length === 0 ? 1 : 0.7,
      alternates: {
        languages: {
          ...languages,
          'x-default': languages.en ?? `${siteUrl}${page.url}`,
        },
      },
    };
  });
}
