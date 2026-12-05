import type { NextConfig } from 'next';
import { createMDX } from 'fumadocs-mdx/next';

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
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
