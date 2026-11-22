import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // ponytail: plain `next start` instead of `output: "standalone"`. Keeps
  // server-only deps (pg) intact without output-tracing surprises; image size
  // does not matter for a local single-user stack.
};

export default nextConfig;
