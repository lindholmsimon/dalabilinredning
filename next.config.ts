import type { NextConfig } from "next";
import { execSync } from "node:child_process";
import pkg from "./package.json";

// Versionsinformation som visas i sidomenyn. Beräknas vid bygget.
function gitCommit() {
  if (process.env.VERCEL_GIT_COMMIT_SHA) return process.env.VERCEL_GIT_COMMIT_SHA.slice(0, 7);
  try { return execSync("git rev-parse --short HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); } catch { return ""; }
}

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_APP_VERSION: pkg.version,
    NEXT_PUBLIC_APP_COMMIT: gitCommit(),
    NEXT_PUBLIC_APP_ENV: process.env.VERCEL_ENV ?? "local",
    NEXT_PUBLIC_APP_BUILT_AT: new Date().toISOString(),
  },
};

export default nextConfig;
