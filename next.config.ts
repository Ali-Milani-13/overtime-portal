import type {
  NextConfig,
} from "next";

const apiOrigin = (
  process.env.API_ORIGIN ||
  "http://localhost:5075"
).replace(/\/$/, "");

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source:
          "/api/:path*",

        destination:
          `${apiOrigin}/api/:path*`,
      },

      // Signatures/files produced by ASP.NET.
      {
        source:
          "/uploads/:path*",

        destination:
          `${apiOrigin}/uploads/:path*`,
      },
    ];
  },
};

export default nextConfig;
