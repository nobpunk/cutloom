import "./build.mjs";
import { spawn } from "node:child_process";
import express from "express";
import multer from "multer";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { randomUUID } from "node:crypto";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { validateClips, formats, transitions, layout } from "./src/engine.mjs";
import { direct } from "./src/vision.mjs";
const port = Number(process.env.PORT || 4317),
  host = "127.0.0.1:" + port,
  origin = "http://" + host;
const app = express(),
  temp = mkdtempSync(join(tmpdir(), "cutloom-"));
const clean = (dir) =>
  rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
process.once("exit", () => clean(temp));
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => process.exit());
app.use((req, res, next) => {
  if (
    req.headers.host !== host ||
    (req.method !== "GET" &&
      (req.headers["x-cutloom"] !== "1" || req.headers.origin !== origin))
  )
    return res.sendStatus(403);
  res.set("X-Content-Type-Options", "nosniff");
  next();
});
app.use(
  express.static("dist"),
  express.static("public"),
  express.json({ limit: "3mb" }),
);
const enabled = Boolean(process.env.VISION_URL && process.env.VISION_MODEL);
app.get("/config", (_, res) =>
  res.json({ vision: enabled ? new URL(process.env.VISION_URL).host : null }),
);
app.post("/vision", async (req, res) => {
  if (!enabled) return res.sendStatus(404);
  try {
    res.json({ order: await direct(req.body) });
  } catch (err) {
    console.error(err.message);
    res.status(422).json({
      error: "Vision gagal merespons. Periksa model, URL, dan dukungan gambar.",
    });
  }
});
const upload = multer({
  storage: multer.diskStorage({
    destination: (req, _, cb) => cb(null, req.dir),
    filename: (_, file, cb) => {
      const ext = {
        "video/mp4": "mp4",
        "video/webm": "webm",
        "audio/mpeg": "mp3",
        "audio/wav": "wav",
        "audio/x-wav": "wav",
        "audio/mp3": "mp3",
      }[file.mimetype];
      if (!ext) return cb(Error("Gunakan MP4/WebM atau MP3/WAV."));
      cb(null, randomUUID() + "." + ext);
    },
  }),
  limits: {
    files: 25,
    fileSize: 512 * 1024 ** 2,
    fields: 1,
    fieldSize: 100000,
  },
}).array("media", 25);
let busy = false,
  build;
app.post("/render", async (req, res) => {
  if (busy)
    return res.status(409).json({ error: "Tunggu ekspor sebelumnya selesai." });
  busy = true;
  const dir = (req.dir = mkdtempSync(join(temp, "render-")));
  try {
    await new Promise((ok, fail) =>
      upload(req, res, (e) => (e ? fail(e) : ok())),
    );
    const p = JSON.parse(req.body.plan);
    if (
      !Object.hasOwn(formats, p.format) ||
      !Object.hasOwn(transitions, p.effect) ||
      !Number.isFinite(p.volume) ||
      p.volume < 0 ||
      p.volume > 1 ||
      !Array.isArray(p.sources) ||
      p.sources.length > 24
    )
      throw Error("Pengaturan tidak valid.");
    const sources = p.sources.map(({ frames }, id) => {
      if (
        !Number.isInteger(frames) ||
        frames < 1 ||
        frames > 108000 ||
        !req.files[id]?.mimetype.startsWith("video/")
      )
        throw Error("Sumber video tidak valid.");
      return { id, frames };
    });
    const clips = validateClips(p.clips, sources);
    if (layout(clips, p.effect).total > 5400)
      throw Error("Maksimal 3 menit per ekspor.");
    const audio = req.files[sources.length];
    if (audio && !audio.mimetype.startsWith("audio/"))
      throw Error("Trek audio tidak valid.");
    // Resolve only files belonging to this job. Never pass caller URLs to Chromium.
    const media = (i) => origin + "/media/" + req.files[i].filename;
    const inputProps = {
      clips: clips.map((c) => ({ ...c, src: media(c.id) })),
      format: p.format,
      effect: p.effect,
      sound: p.sound === true,
      music: audio ? media(sources.length) : null,
      volume: p.volume,
    };
    for (const f of req.files) assets.set(f.filename, f.path);
    build ??= bundle({
      entryPoint: resolve("src/index.jsx"),
      outDir: join(temp, "bundle"),
      gitSource: null,
    }).catch((e) => {
      build = null;
      throw e;
    });
    const serveUrl = await build,
      composition = await selectComposition({
        serveUrl,
        id: "Cutloom",
        inputProps,
      });
    const outputLocation = join(dir, "cutloom.mp4");
    await renderMedia({
      composition,
      serveUrl,
      inputProps,
      codec: "h264",
      outputLocation,
      concurrency: 2,
      licenseKey: process.env.REMOTION_LICENSE_KEY || null,
      isProduction: process.env.NODE_ENV !== "test",
    });
    await new Promise((done) =>
      res.download(outputLocation, "Cutloom.mp4", done),
    );
  } catch (e) {
    console.error(e);
    if (!res.headersSent)
      res.status(422).json({ error: e.message.slice(0, 230) });
  } finally {
    for (const f of req.files || []) assets.delete(f.filename);
    busy = false;
    clean(dir);
  }
});
const assets = new Map();
app.get("/media/:name", (req, res) => {
  const path = assets.get(req.params.name);
  if (!path) return res.sendStatus(404);
  res.set("Access-Control-Allow-Origin", "*").sendFile(path);
});
app.listen(port, "127.0.0.1", () => {
  console.log("Cutloom  " + origin);
  if (process.platform === "win32" && process.env.CUTLOOM_OPEN === "1")
    spawn("explorer.exe", [origin], { stdio: "ignore" }).on("error", () =>
      console.log("Buka " + origin),
    );
});
