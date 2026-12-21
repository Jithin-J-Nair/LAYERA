const apiTarget = process.env.API_PROXY_TARGET || 'http://127.0.0.1:4000';
/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  allowedDevOrigins: ['127.0.0.1', '3002-ikzzdh5xir7l2s3bw8v5x.e2b.app'],
  async rewrites() { return [{ source: '/api/v1/:path*', destination: `${apiTarget}/api/v1/:path*` }]; },
};
export default nextConfig;
