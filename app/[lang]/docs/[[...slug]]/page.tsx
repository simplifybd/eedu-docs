import { source } from '@/lib/source';
import {
  DocsBody,
  DocsDescription,
  DocsPage,
  DocsTitle,
  MarkdownCopyButton,
  ViewOptionsPopover,
} from 'fumadocs-ui/layouts/docs/page';
import { notFound } from 'next/navigation';
import { getMDXComponents } from '@/components/mdx';
import type { Metadata } from 'next';
import { createRelativeLink } from 'fumadocs-ui/mdx';
import { getPageMarkdownUrl, gitConfig, siteUrl } from '@/lib/shared';
import {
  DOCS_WEBSITE_ID,
  docsMetadata,
  ORGANIZATION_ID,
  ogLocale,
  serializeJsonLd,
  siteConfig,
} from '@/lib/seo';

type Props = {
  params: Promise<{ lang: string; slug?: string[] }>;
};

export default async function Page({ params }: Props) {
  const { lang, slug } = await params;
  const page = source.getPage(slug, lang);
  if (!page) notFound();

  const MDX = page.data.body;
  const markdownUrl = getPageMarkdownUrl(page).url;
  const pageUrl = `${siteUrl}${page.url}`;

  // TechArticle + breadcrumbs let search and answer engines cite a guide as a
  // how-to from eEdu.bd and show where it sits in the help center.
  const breadcrumbs = [
    { name: lang === 'bn' ? 'হেল্প সেন্টার' : 'Help Center', url: `${siteUrl}/${lang}/docs` },
    ...page.slugs.map((_, i) => {
      const crumb = source.getPage(page.slugs.slice(0, i + 1), lang);
      return crumb
        ? { name: crumb.data.title, url: `${siteUrl}${crumb.url}` }
        : null;
    }),
  ].filter((c): c is { name: string; url: string } => c !== null);

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'TechArticle',
      headline: page.data.title,
      description: page.data.description,
      url: pageUrl,
      mainEntityOfPage: pageUrl,
      inLanguage: lang === 'bn' ? 'bn-BD' : 'en-BD',
      image: `${siteUrl}${siteConfig.ogImage}`,
      author: { '@id': ORGANIZATION_ID },
      publisher: { '@id': ORGANIZATION_ID },
      isPartOf: { '@id': DOCS_WEBSITE_ID },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: breadcrumbs.map((crumb, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: crumb.name,
        item: crumb.url,
      })),
    },
  ];

  return (
    <DocsPage toc={page.data.toc} full={page.data.full}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <DocsTitle>{page.data.title}</DocsTitle>
      <DocsDescription className="mb-0">{page.data.description}</DocsDescription>
      <div className="flex flex-row gap-2 items-center border-b pb-6">
        <MarkdownCopyButton markdownUrl={markdownUrl} />
        <ViewOptionsPopover
          markdownUrl={markdownUrl}
          githubUrl={`https://github.com/${gitConfig.user}/${gitConfig.repo}/blob/${gitConfig.branch}/content/docs/${page.path}`}
        />
      </div>
      <DocsBody>
        <MDX
          components={getMDXComponents({
            // this allows you to link to other pages with relative file paths
            a: createRelativeLink(source, page),
          })}
        />
      </DocsBody>
    </DocsPage>
  );
}

export function generateStaticParams() {
  return source.generateParams();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, slug } = await params;
  const page = source.getPage(slug, lang);
  if (!page) notFound();

  const path = page.url;
  const restPath = page.slugs.length
    ? `/docs/${page.slugs.join('/')}`
    : '/docs';

  return {
    title: page.data.title,
    description: page.data.description,
    alternates: {
      canonical: path,
      languages: {
        en: `${siteUrl}/en${restPath}`,
        bn: `${siteUrl}/bn${restPath}`,
        'x-default': `${siteUrl}/en${restPath}`,
      },
    },
    openGraph: {
      ...docsMetadata.openGraph,
      type: 'article',
      locale: ogLocale(lang),
      alternateLocale: [ogLocale(lang === 'bn' ? 'en' : 'bn')],
      url: `${siteUrl}${path}`,
      title: page.data.title,
      description: page.data.description,
    },
    // Spread the defaults: a bare object here would drop the card image and handle.
    twitter: {
      ...docsMetadata.twitter,
      title: page.data.title,
      description: page.data.description,
    },
  };
}