import { RootProvider } from 'fumadocs-ui/provider/next';
import { i18nProvider } from 'fumadocs-ui/i18n';
import { translations } from '@/lib/i18n';
import {
  absoluteUrl,
  DOCS_WEBSITE_ID,
  ORGANIZATION_ID,
  serializeJsonLd,
  siteConfig,
} from '@/lib/seo';
import { Inter, Noto_Sans_Bengali } from 'next/font/google';
import '../global.css';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

const notoSansBengali = Noto_Sans_Bengali({
  subsets: ['bengali', 'latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-noto-bengali',
});

const organizationJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': ORGANIZATION_ID,
  name: siteConfig.name,
  alternateName: 'Electronic Education Ecosystem',
  url: 'https://eedu.bd',
  logo: {
    '@type': 'ImageObject',
    url: absoluteUrl('/icon.png'),
    width: 512,
    height: 512,
  },
  image: absoluteUrl(siteConfig.ogImage),
  email: siteConfig.supportEmail,
  telephone: siteConfig.supportPhone,
  address: {
    '@type': 'PostalAddress',
    streetAddress: '26 A/B, 2nd Colony, Mazar Road, Mirpur-1',
    addressLocality: 'Dhaka',
    postalCode: '1216',
    addressCountry: 'BD',
  },
  sameAs: [
    siteConfig.social.facebook,
    siteConfig.social.instagram,
    siteConfig.social.linkedin,
    siteConfig.social.youtube,
  ],
};

const websiteJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': DOCS_WEBSITE_ID,
  name: siteConfig.title,
  url: siteConfig.url,
  inLanguage: ['en-BD', 'bn-BD'],
  publisher: { '@id': ORGANIZATION_ID },
};

export default async function Layout({
  params,
  children,
}: {
  params: Promise<{ lang: string }>;
  children: React.ReactNode;
}) {
  const { lang } = await params;

  return (
    <html
      lang={lang}
      className={`${inter.variable} ${notoSansBengali.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(organizationJsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(websiteJsonLd) }}
        />
      </head>
      <body
        className="flex flex-col min-h-screen"
        suppressHydrationWarning
      >
        <RootProvider
          i18n={i18nProvider(translations, lang)}
          search={{
            options: { type: 'static', api: '/search/search-index.json' },
          }}
        >
          {children}
        </RootProvider>
      </body>
    </html>
  );
}