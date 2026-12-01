/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // bundle the QoreChain kits so ESM-only dependencies resolve the same way in every runtime
  transpilePackages: ["@qorechain/sdk", "@qorechain/pqc", "@qorechain/qoreseal", "@qorechain/qoresign", "@qorechain/evm", "@cosmjs/crypto"],
  webpack: (config) => {
    config.resolve.fallback = { ...config.resolve.fallback, fs: false, net: false, tls: false, crypto: false, path: false };
    return config;
  },
  eslint: { ignoreDuringBuilds: true },
  typescript: { ignoreBuildErrors: false },
};
export default nextConfig;
