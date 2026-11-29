import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A render reads the catalogue's pictures from public/ on disk (see
  // src/agent/product-images.ts). Files in public/ are not part of a
  // serverless function unless the build's file trace lists them, so they are
  // named here for the agent route. The key is a glob: the brackets of the
  // route's dynamic segment are escaped, or they would be a character class
  // and match nothing.
  outputFileTracingIncludes: {
    "/api/agent/\\[tool\\]": ["./public/catalog-demo/**/*"],
  },
};

export default nextConfig;
