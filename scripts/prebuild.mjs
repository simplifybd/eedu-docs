#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { createI18nSearchAPI } from "fumadocs-core/search/server";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://docs.eedu.bd";
const CONTENT_DIR = join(process.cwd(), "content/docs");
const PUBLIC_DIR = join(process.cwd(), "public");
const LANGUAGES = ["en", "bn"];

const ROOT_TITLES = {
  en: "eEdu.bd Help Center",
  bn: "eEdu.bd হেল্প সেন্টার",
};

// content extraction

function stripFrontmatter(mdx) {
  const match = mdx.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  if (!match) return { frontmatter: "", body: mdx };
  return { frontmatter: match[1], body: mdx.slice(match[0].length) };
}

function parseFrontmatter(frontmatter) {
  const get = (key) => {
    const line = frontmatter
      .split("\n")
      .find((l) => l.startsWith(`${key}:`) || l.startsWith(`${key} :`));
    return line
      ? line
          .split(":")
          .slice(1)
          .join(":")
          .trim()
          .replace(/^["']|["']$/g, "")
      : undefined;
  };
  return { title: get("title"), description: get("description") };
}

function toText(body) {
  return body
    .replace(/```[\s\S]*?```/g, " ") // fenced code blocks
    .replace(/`[^`]*`/g, " ") // inline code
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ") // images
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // links -> label
    .replace(/<[^>]+>/g, " ") // html
    .replace(/^---.*$/gm, " ") // remaining frontmatter
    .replace(/[#>*|_~-]/g, " ") // markers
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function listMdx(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listMdx(full));
    else if (entry.name.endsWith(".mdx")) out.push(full);
  }
  return out;
}

function slugFromPath(localeFile, lang) {
  const rel = relative(join(CONTENT_DIR, lang), localeFile)
    .split(sep)
    .join("/");
  const file = rel.replace(/\.mdx$/, "");
  if (file === "index") return "";
  return file
    .split("/")
    .map((seg) => (seg === "index" ? "" : seg))
    .filter(Boolean)
    .join("/");
}

// assets

function buildSearchIndex() {
  const indexes = [];

  for (const lang of LANGUAGES) {
    const dir = join(CONTENT_DIR, lang);
    if (!dirExists(dir)) continue;

    for (const file of listMdx(dir)) {
      const mdx = readFileSync(file, "utf8");
      const { frontmatter, body } = stripFrontmatter(mdx);
      const { title, description } = parseFrontmatter(frontmatter);
      const slug = slugFromPath(file, lang);
      const url = `/${lang}/docs${slug ? `/${slug}` : ""}`;

      indexes.push({
        title: title ?? slug.split("/").pop() ?? lang,
        description,
        breadcrumbs: [ROOT_TITLES[lang]],
        content: toText(body),
        url,
        locale: lang,
      });
    }
  }

  const search = createI18nSearchAPI("simple", {
    i18n: { languages: LANGUAGES, defaultLanguage: "en" },
    indexes,
  });

  return search.export().then((data) => JSON.stringify(data));
}

/** Last real edit of a page: its git commit date, else the file's mtime. */
function lastModified(file) {
  try {
    const date = execFileSync("git", ["log", "-1", "--format=%cs", "--", file], {
      stdio: ["ignore", "pipe", "ignore"],
    })
      .toString()
      .trim();
    if (date) return date;
  } catch {
    // Not a git checkout (e.g. a CI tarball): fall back to the file time.
  }
  return statSync(file).mtime.toISOString().slice(0, 10);
}

function escapeXml(value) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Every page exists in both languages under the same slug, so each entry
 * lists its hreflang siblings; Google uses these to serve the Bengali page to
 * Bengali searchers instead of treating the pair as duplicates.
 */
function buildSitemap(pages) {
  const bySlug = new Map();
  for (const page of pages) {
    if (!bySlug.has(page.slug)) bySlug.set(page.slug, new Map());
    bySlug.get(page.slug).set(page.lang, page);
  }

  const items = pages.map((page) => {
    const siblings = bySlug.get(page.slug);
    const alternates = [...siblings.values()].map(
      (alt) =>
        `    <xhtml:link rel="alternate" hreflang="${alt.lang}" href="${escapeXml(SITE_URL + alt.url)}"/>`,
    );
    const fallback = siblings.get("en") ?? page;
    alternates.push(
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(SITE_URL + fallback.url)}"/>`,
    );
    return `  <url>
    <loc>${escapeXml(SITE_URL + page.url)}</loc>
    <lastmod>${page.lastmod}</lastmod>
${alternates.join("\n")}
  </url>`;
  });

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${items.join("\n")}
</urlset>
`;
}

const robots = `# https://www.robotstxt.org/robotstxt.html
User-agent: *
Allow: /

# AI search and assistant crawlers are welcome; a plain-text summary of the
# docs for them lives at /llms.txt and /llms-full.txt.
User-agent: GPTBot
User-agent: OAI-SearchBot
User-agent: ChatGPT-User
User-agent: ClaudeBot
User-agent: Claude-SearchBot
User-agent: Claude-User
User-agent: PerplexityBot
User-agent: Perplexity-User
User-agent: Google-Extended
User-agent: Applebot-Extended
Allow: /

Sitemap: ${SITE_URL}/sitemap.xml
`;

/** MDX body as readable Markdown: drops imports and JSX components, keeps prose. */
function toMarkdown(body) {
  return body
    .replace(/^(import|export) .*$/gm, "")
    .replace(/<[A-Z][\s\S]*?\/>/g, "")
    .replace(/<\/?[A-Z][^>]*>/g, "")
    .replace(/\]\((\/(?:en|bn)\/docs[^)]*)\)/g, (_, path) => `](${SITE_URL}${path})`)
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const LLMS_INTRO = `# eEdu.bd Help Center

> Official step-by-step documentation for eEdu.bd, the school management platform for schools, colleges, madrasas and coaching centres in Bangladesh. It covers biometric/RFID attendance devices, daily school operations (students, teachers, attendance, exams and results, fees and receipts, payroll, library, transport and hostel), institute websites and custom domains, the student and parent portal, and troubleshooting. Every guide exists in English (/en/docs) and Bengali (/bn/docs).

Product site: https://eedu.bd (pricing: https://eedu.bd/pricing, FAQ: https://eedu.bd/faq). Support: support@eedu.bd, +880 9696-600240.`;

function sectionOf(page) {
  return page.slug.includes("/") ? page.slug.split("/")[0] : "general";
}

function titleCase(slug) {
  return slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function buildLlmsTxt(pages) {
  const english = pages.filter((p) => p.lang === "en");
  const sections = new Map();
  for (const page of english) {
    const key = sectionOf(page);
    if (!sections.has(key)) sections.set(key, []);
    sections.get(key).push(page);
  }

  const out = [LLMS_INTRO, ""];
  const ordered = [...sections].sort(([a], [b]) => (a === "general" ? -1 : b === "general" ? 1 : 0));
  for (const [key, list] of ordered) {
    out.push(`## ${key === "general" ? "Getting started" : titleCase(key)}`, "");
    for (const page of list) {
      out.push(`- [${page.title}](${SITE_URL}${page.url})${page.description ? `: ${page.description}` : ""}`);
    }
    out.push("");
  }
  out.push(
    "## Optional",
    "",
    `- [Full text of every English guide](${SITE_URL}/llms-full.txt): all guides in one Markdown file.`,
    ...pages
      .filter((p) => p.lang === "bn")
      .map((p) => `- [${p.title}](${SITE_URL}${p.url})${p.description ? `: ${p.description}` : ""}`),
    "",
  );
  return out.join("\n");
}

function buildLlmsFullTxt(pages) {
  const docs = pages
    .filter((p) => p.lang === "en")
    .map(
      (page) =>
        `## ${page.title}\n\nSource: ${SITE_URL}${page.url}\n${page.description ? `\n${page.description}\n` : ""}\n${toMarkdown(page.body)}\n`,
    );
  return `${LLMS_INTRO}\n\n${docs.join("\n")}`;
}

const manifest = JSON.stringify(
  {
    name: "eEdu.bd Docs",
    short_name: "eEdu.bd",
    description:
      "Step-by-step help for eEdu.bd — connect biometric devices, run attendance, collect fees, manage exams, payroll, and your school website.",
    start_url: "/en/docs",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#0f172a",
    lang: "en-BD",
    categories: ["education", "business", "reference"],
    icons: [
      { src: "/icon.png", sizes: "512x512", type: "image/png" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
      { src: "/favicon.ico", sizes: "any", type: "image/x-icon" },
    ],
  },
  null,
  2,
);

const redirects = `/  /en/docs  302
/docs  /en/docs  302
/en  /en/docs  302
/bn  /bn/docs  302
`;

// helpers

function dirExists(dir) {
  try {
    return readdirSync(dir).length >= 0;
  } catch {
    return false;
  }
}

function collectPages() {
  const pages = [];
  for (const lang of LANGUAGES) {
    const dir = join(CONTENT_DIR, lang);
    if (!dirExists(dir)) continue;
    for (const file of listMdx(dir)) {
      const slug = slugFromPath(file, lang);
      const { frontmatter, body } = stripFrontmatter(readFileSync(file, "utf8"));
      const { title, description } = parseFrontmatter(frontmatter);
      pages.push({
        lang,
        slug,
        url: `/${lang}/docs${slug ? `/${slug}` : ""}`,
        title: title ?? (slug.split("/").pop() || ROOT_TITLES[lang]),
        description,
        body,
        lastmod: lastModified(file),
      });
    }
  }
  return pages;
}

async function main() {
  mkdirSync(join(PUBLIC_DIR, "search"), { recursive: true });

  const searchIndex = await buildSearchIndex();
  writeFileSync(join(PUBLIC_DIR, "search", "search-index.json"), searchIndex);

  const pages = collectPages();
  writeFileSync(join(PUBLIC_DIR, "robots.txt"), robots);
  writeFileSync(join(PUBLIC_DIR, "sitemap.xml"), buildSitemap(pages));
  writeFileSync(join(PUBLIC_DIR, "manifest.webmanifest"), manifest);
  writeFileSync(join(PUBLIC_DIR, "_redirects"), redirects);
  writeFileSync(join(PUBLIC_DIR, "llms.txt"), buildLlmsTxt(pages));
  writeFileSync(join(PUBLIC_DIR, "llms-full.txt"), buildLlmsFullTxt(pages));

  console.log(
    `[prebuild] wrote search-index.json (${pages.length} pages), robots.txt, sitemap.xml, llms.txt, llms-full.txt, manifest.webmanifest, _redirects`,
  );
}

main().catch((err) => {
  console.error("[prebuild] failed:", err);
  process.exit(1);
});
