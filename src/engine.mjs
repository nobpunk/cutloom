export const fps = 30;
export const formats = {
  "16:9": [1280, 720],
  "9:16": [720, 1280],
  "1:1": [1080, 1080],
};
export const transitions = { "Fade blur": 12, Dissolve: 10, Cut: 0 };
export const clamp = (x, min, max) => Math.max(min, Math.min(x, max));
export function layout(clips, effect) {
  const edges = clips
    .slice(1)
    .map((c, i) =>
      Math.min(
        transitions[effect],
        Math.floor(c.length / 2),
        Math.floor(clips[i].length / 2),
      ),
    );
  let end = 0;
  const items = clips.map((c, i) => {
    const enter = edges[i - 1] || 0,
      exit = edges[i] || 0,
      from = end - enter;
    end = from + c.length;
    return { ...c, enter, exit, from };
  });
  return { items, total: end };
}
// Mean RGB in a 4 x 3 grid preserves coarse spatial arrangement.
export function describe(data, w, h) {
  const vector = Array(36).fill(0);
  let sum = 0,
    square = 0;
  for (let p = 0; p < w * h; p++) {
    const i = p * 4,
      cell =
        3 *
        (Math.floor(((p % w) * 4) / w) +
          4 * Math.floor((Math.floor(p / w) * 3) / h));
    for (let j = 0; j < 3; j++)
      vector[cell + j] += (data[i + j] * 12) / (w * h * 255);
    const l =
      (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
    sum += l;
    square += l * l;
  }
  const light = sum / (w * h);
  return {
    vector,
    contrast: Math.sqrt(Math.max(0, square / (w * h) - light * light)),
    light,
  };
}
const distance = (a, b) =>
  Math.sqrt(a.reduce((s, v, j) => s + (v - b[j]) ** 2, 0) / a.length);
// Deterministic farthest-first seeding, then Lloyd's k-means on the sampled frames.
export function highlights(samples, limit, energy) {
  if (!samples.length || limit < 1) return [];
  const centers = [samples[0].vector];
  const nearest = (x) => Math.min(...centers.map((v) => distance(x.vector, v)));
  while (centers.length < Math.min(samples.length, limit)) {
    const next = samples.reduce((a, b) => (nearest(a) >= nearest(b) ? a : b));
    if (nearest(next) < 0.045) break;
    centers.push(next.vector);
  }
  let groups;
  for (let pass = 0; pass < 8; pass++) {
    groups = centers.map(() => []);
    for (const x of samples) {
      const d = centers.map((v) => distance(x.vector, v));
      groups[d.indexOf(Math.min(...d))].push(x);
    }
    groups.forEach((group, j) => {
      if (group.length)
        centers[j] = centers[j].map(
          (_, i) => group.reduce((a, b) => a + b.vector[i], 0) / group.length,
        );
    });
  }
  const score = (x) =>
    x.contrast * 1.7 -
    Math.abs(x.light - 0.5) * 0.42 +
    energy * Math.min(0.32, x.motion);
  return groups
    .filter((g) => g.length)
    .map((g) => g.reduce((a, b) => (score(a) >= score(b) ? a : b)))
    .sort((a, b) => a.frame - b.frame);
}
export function autoEdit(sources, pace) {
  const [length, energy] = {
    Cepat: [45, 1.6],
    Normal: [90, 0.5],
    Santai: [150, -0.85],
  }[pace];
  const clips = [];
  for (const s of sources) {
    const len = Math.min(s.frames, length);
    const count = Math.min(
      4,
      Math.floor(s.frames / len),
      Math.max(1, Math.floor(24 / sources.length)),
    );
    const used = [];
    for (const pick of highlights(s.samples, count, energy)) {
      const start = clamp(pick.frame - Math.floor(len / 2), 0, s.frames - len);
      if (used.some((x) => Math.abs(x - start) < len * 0.8)) continue;
      used.push(start);
      clips.push({ id: s.id, start, length: len });
    }
  }
  return clips;
}
export function validateClips(clips, sources) {
  if (!Array.isArray(clips) || clips.length < 1 || clips.length > 48)
    throw Error("Jumlah klip tidak valid.");
  return clips.map(({ id, start, length }) => {
    const s = sources.find((x) => x.id === id);
    if (
      !s ||
      !Number.isInteger(start) ||
      start < 0 ||
      !Number.isInteger(length) ||
      length < 1 ||
      start + length > s.frames
    )
      throw Error("Rentang potongan di luar video.");
    return { id, start, length };
  });
}
export function motion(a, b) {
  return b ? distance(a.vector, b.vector) : 0;
}
