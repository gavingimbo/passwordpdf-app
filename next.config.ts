import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@jspawn/qpdf-wasm", "archiver", "node-qpdf2"],
};

export default nextConfig;
