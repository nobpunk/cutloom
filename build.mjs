import { build } from "esbuild";
await build({
  entryPoints: ["src/editor.jsx"],
  outdir: "dist",
  bundle: true,
  jsx: "automatic",
  loader: { ".woff2": "file", ".woff": "file" },
  minify: true,
  define: { "process.env.NODE_ENV": '"production"' },
});
