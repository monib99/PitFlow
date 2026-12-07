import type { NextConfig } from "next";

/*
  PitFlow is built as a static site so it can be hosted on GitHub Pages.
  PAGES_BASE_PATH is set by the GitHub Pages workflow (e.g. "/PitFlow").
*/
const nextConfig: NextConfig = {
  output: "export",
  basePath: process.env.PAGES_BASE_PATH || "",
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
