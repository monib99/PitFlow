/*
  Builds a click-through preview of PitFlow into preview/dist/ (index.html + app.js + app.css).
  It runs the same screens as the real app, with a #hash router instead of Next.js,
  so it can be opened from any static host. Run: npm run preview:build
*/
import { build } from "esbuild";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const out = resolve(here, "dist");
mkdirSync(out, { recursive: true });

await build({
  entryPoints: [resolve(here, "main.tsx")],
  bundle: true,
  minify: true,
  format: "iife",
  target: "es2020",
  jsx: "automatic",
  outfile: resolve(out, "app.js"),
  alias: {
    "next/link": resolve(here, "shims/link.tsx"),
    "next/navigation": resolve(here, "shims/navigation.ts"),
    "@": root,
  },
  define: { "process.env.NODE_ENV": '"production"', "process.env.NEXT_PUBLIC_PF_DEMO": '"1"' },
  // jsPDF only needs these for HTML rendering, which PitFlow does not use
  external: ["html2canvas", "dompurify", "canvg"],
  logLevel: "warning",
});

writeFileSync(resolve(out, "app.css"), readFileSync(resolve(root, "app/globals.css"), "utf8"));

writeFileSync(
  resolve(out, "index.html"),
  `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>PitFlow preview</title>
<meta name="claude:search" content="A clickable preview of PitFlow, a business manager app for independent tyre shops and garages. Move between a dashboard, customers, vehicles, a quote calculator with a pipeline board, stock and a bay-by-bay bookings diary. Dark sidebar, purple and teal accents, light and dark themes. All data is made up demo data.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="app.css">
</head>
<body>
<div id="root"></div>
<script src="app.js"></script>
</body>
</html>
`,
);
console.log("Preview built in preview/dist");
