import type { NextConfig } from "next";

const config: NextConfig = {
  output: "standalone",
  experimental: { cpus: 2 },
  webpack(config, { isServer }) {
    if (!isServer) {
      // The drafting worker executes in the browser, never with native Node runtimes.
      config.resolve.alias = {
        ...config.resolve.alias,
        "onnxruntime-node$": false,
        sharp$: false,
      };
    }
    return config;
  },
};

export default config;
