import { createMDX } from 'fumadocs-mdx/next';

const withMDX = createMDX();

const config = {
  reactStrictMode: true,
  trailingSlash: false,
  experimental: {
    globalNotFound: true,
  },
  images: {
    unoptimized: true,
  },
  poweredByHeader: false,
  ...(process.env.NODE_ENV === "development"
    ? {
        rewrites: async () => [
          {
            source: "/docs/:path*",
            has: [{ type: "cookie", key: "NEXT_LOCALE", value: "en" }],
            destination: "/en/docs/:path*",
          },
          { source: "/docs/:path*", destination: "/bn/docs/:path*" },
        ],
      }
    : { output: "export" }),
};

export default withMDX(config);