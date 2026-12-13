import { describe, fps, motion } from "./engine.mjs";
const load = (element, event, run) =>
  new Promise((resolve, reject) => {
    const fail = () =>
      finish(() =>
        reject(Error("Video tidak terbaca. Coba MP4 H.264 atau WebM.")),
      );
    const done = () => finish(resolve);
    const timer = setTimeout(fail, 15000);
    function finish(fn) {
      clearTimeout(timer);
      element.removeEventListener(event, done);
      element.removeEventListener("error", fail);
      fn();
    }
    element.addEventListener(event, done);
    element.addEventListener("error", fail);
    run();
  });
export async function analyze(file, id) {
  const src = URL.createObjectURL(file),
    v = document.createElement("video");
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  try {
    await load(v, "loadeddata", () => (v.src = src));
    const frames = Math.floor(v.duration * fps + 0.0001);
    if (!Number.isFinite(frames) || frames < 2 || frames > 108000)
      throw Error("Pilih video antara 0,1 detik dan 60 menit.");
    const c = document.createElement("canvas");
    c.width = 240;
    c.height = 135;
    const ctx = c.getContext("2d", { willReadFrequently: true }),
      samples = [];
    const count = Math.min(60, Math.max(1, Math.ceil(v.duration * 2)));
    for (let i = 0; i < count; i++) {
      const frame = Math.floor(((i + 0.5) * frames) / count);
      if (frame) await load(v, "seeked", () => (v.currentTime = frame / fps));
      ctx.drawImage(v, 0, 0, 240, 135);
      const thumb = c.toDataURL("image/jpeg", 0.75);
      ctx.drawImage(v, 0, 0, 32, 18);
      const features = describe(ctx.getImageData(0, 0, 32, 18).data, 32, 18);
      samples.push({
        ...features,
        thumb,
        frame,
        motion: motion(features, samples.at(-1)),
      });
    }
    return { file, id, src, frames, samples, name: file.name };
  } catch (e) {
    URL.revokeObjectURL(src);
    throw e;
  } finally {
    v.removeAttribute("src");
    v.load();
  }
}
export function cover(s, frame) {
  return s.samples.reduce((a, b) =>
    Math.abs(a.frame - frame) <= Math.abs(b.frame - frame) ? a : b,
  ).thumb;
}
