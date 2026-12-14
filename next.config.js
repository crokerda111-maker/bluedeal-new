const workers = process.env.BLUEDEAL_WORKERS_TARGET;
if (workers && !["production", "preview"].includes(workers)) throw new Error("Unknown Workers target");
if (workers && !/^[a-f0-9]{40}$/i.test(process.env.BLUEDEAL_BUILD_SHA || "")) throw new Error("Missing Workers build revision");

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Only non-secret build constants. Keep the same identifiers for the PC
  // publisher, affiliate namespace and indexing checks on both platforms.
  ...(workers ? {
    env: {
      BLUEDEAL_WORKERS_TARGET: workers,
      VERCEL_GIT_COMMIT_SHA: process.env.BLUEDEAL_BUILD_SHA,
      VERCEL_ENV: workers,
    },
    // The daily collector runs on the PC. Keep its HTML parser out of Workers.
    webpack(config, { isServer, webpack }) {
      if (isServer) config.plugins.push(new webpack.NormalModuleReplacementPlugin(/\/collectDailyPc$/, require.resolve("./ops/cloudflare/no-collector.js")));
      return config;
    },
  } : {}),
  reactStrictMode: true,
  turbopack: { root: __dirname },
  poweredByHeader: false,
  images: {
    maximumRedirects: 0,
    remotePatterns: [
      { protocol: "https", hostname: "gdimg.gmarket.co.kr", port: "", pathname: "/*/still/*" },
      { protocol: "https", hostname: "thumbnail.coupangcdn.com", port: "", pathname: "/thumbnails/remote/*/image/vendor_inventory/**", search: "" },
      { protocol: "https", hostname: "thumbnail.coupangcdn.com", port: "", pathname: "/thumbnails/remote/*/image/retail/images/**", search: "" },
    ],
  },
  headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ],
    }];
  },
};

nextConfig.env = {
  ...nextConfig.env,
  NEXT_PUBLIC_BLUEDEAL_IMAGES: JSON.stringify(workers ? require("./ops/cloudflare/verified-images.cjs").imageMap() : {}),
};
module.exports = nextConfig;
