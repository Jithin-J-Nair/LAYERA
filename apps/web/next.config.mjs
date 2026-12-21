const apiTarget = process.env.API_PROXY_TARGET || 'http://127.0.0.1:4000';
/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  allowedDevOrigins: ['127.0.0.1'],
  async rewrites() { return [{ source: '/api/v1/:path*', destination: `${apiTarget}/api/v1/:path*` }]; },
};
export default nextConfig;
