import {
  defaultLocale,
  isLocale,
  LOCALE_COOKIE,
  localeCookie,
  type Locale,
} from "./lib/locale";

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

function savedLocale(request: Request): Locale | null {
  const value = request.headers
    .get("Cookie")
    ?.match(new RegExp(`(?:^|;\\s*)${LOCALE_COOKIE}=([^;]*)`))?.[1];
  return isLocale(value) ? value : null;
}

function cleanPath(pathname: string): { prefix: Locale | null; path: string } {
  const segments = pathname.split("/").filter(Boolean);
  const prefix = isLocale(segments[0]) ? segments[0] : null;
  if (prefix) segments.shift();
  return { prefix, path: `/${segments.join("/") || "docs"}` };
}

const worker = {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const saved = savedLocale(request);
    const { prefix, path } = cleanPath(url.pathname);

    if (path !== url.pathname) {
      const headers = new Headers({ Location: path + url.search });
      if (prefix) headers.set("Clear-Site-Data", '"cache"');
      // An old "/en" link asked for English; the clean address opens in Bangla without this.
      if (prefix === "en" && !saved)
        headers.set("Set-Cookie", localeCookie("en"));
      return new Response(null, { status: 301, headers });
    }

    // The static export holds each page twice, under /bn and /en.
    url.pathname = `/${saved ?? defaultLocale}${path}`;
    const asset = await env.ASSETS.fetch(new Request(url, request));
    const response = new Response(asset.body, asset);
    // One address serves both languages, so a shared cache would mix them up.
    response.headers.set("Cache-Control", "private, no-cache");
    // Tells the Next.js router which exported route a client navigation received.
    response.headers.set(
      "x-nextjs-rewritten-path",
      url.pathname.replace(/(?:\/__next\.[^/]*)?\.txt$/, ""),
    );
    return response;
  },
};

export default worker;
