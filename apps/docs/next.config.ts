import type { NextConfig } from 'next';
import { createMDX } from 'fumadocs-mdx/next';

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  async redirects() {
    // Pages removed when cursor.js became free and open source.
    return [
      { source: '/pro', destination: '/docs', permanent: true },
      { source: '/dashboard/:path*', destination: '/docs/plugins/tts', permanent: true },
      { source: '/login', destination: '/', permanent: true },
      { source: '/refund', destination: '/terms', permanent: true },
      { source: '/docs/pro-installation', destination: '/docs/installation', permanent: true },
      { source: '/docs/plugins/geminitts', destination: '/docs/plugins/tts', permanent: true },
      { source: '/demos/geminitts', destination: '/demos/tts', permanent: true },
    ];
  },
  async rewrites() {
    return [
      {
        source: '/voices/:path*',
        destination: 'https://thagcvsquukldham.public.blob.vercel-storage.com/tts/:path*',
      },
    ];
  },
};

const withMDX = createMDX({});

export default withMDX(nextConfig);
