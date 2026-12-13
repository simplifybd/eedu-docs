import { createMDX } from 'fumadocs-mdx/next';

const withMDX = createMDX();

const config = {
  reactStrictMode: true,
  output: "export",
  trailingSlash: false,
  experimental: {
    globalNotFound: true,
  },
  images: {
    unoptimized: true,
  },
  poweredByHeader: false,
};

export default withMDX(config);