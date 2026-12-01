import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: { "/chapters/[slug]": ["./content/**/*"] },
};

export default nextConfig;
