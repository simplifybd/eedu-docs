import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/shared';

const AI_CRAWLERS = [
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'Claude-SearchBot',
  'Claude-User',
  'PerplexityBot',
  'Perplexity-User',
  'Google-Extended',
  'Applebot-Extended',
  'Cloudflare-AI-Search',
];

export const dynamic = 'force-static';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/cdn-cgi/'],
      },
      {
        userAgent: AI_CRAWLERS,
        allow: '/',
        disallow: ['/cdn-cgi/'],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
