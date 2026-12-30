/** @type {import('next').NextConfig} */
const nextConfig = {
  cacheComponents: false,
  partialPrefetching: false,
  experimental: {
    optimizePackageImports: ["lucide-react"],
  },
  headers() {
    return [
      {
        source: "/admin",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, must-revalidate",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
