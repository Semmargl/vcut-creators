import type { NextConfig } from 'next';

// Обычная статическая страница: ни сервера, ни базы, ни ключей.
const nextConfig: NextConfig = { reactStrictMode: true, images: { unoptimized: true } };

export default nextConfig;
