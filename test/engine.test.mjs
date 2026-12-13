import test from "node:test";
import assert from "node:assert/strict";
import {
  autoEdit,
  describe,
  highlights,
  layout,
  validateClips,
} from "../src/engine.mjs";
import { direct, parsePlan } from "../src/vision.mjs";
import { createServer } from "node:http";
const sample = (frame, color, motion = 0) => ({
  frame,
  vector: [color, color, color],
  motion,
  contrast: 0.2,
  light: 0.5,
});
test("transition math counts overlap once", () => {
  const clips = [{ length: 42 }, { length: 42 }];
  assert.equal(layout(clips, "Fade blur").total, 72);
  assert.equal(layout(clips, "Dissolve").total, 74);
  assert.equal(layout(clips, "Cut").total, 84);
});
test("short shots never have three layers on screen", () => {
  for (let n = 1; n <= 52; n++) {
    const { items, total } = layout(
      [{ length: 44 }, { length: n }, { length: 43 }],
      "Fade blur",
    );
    for (const it of items) assert.ok(it.enter + it.exit <= it.length);
    for (let i = 0; i < total; i++)
      assert.ok(
        [1, 2].includes(
          items.filter((c) => i >= c.from && i < c.from + c.length).length,
        ),
      );
  }
});
test("frame descriptor normalizes color", () => {
  const d = describe(new Uint8Array(32 * 18 * 4).fill(255), 32, 18);
  assert.ok(d.vector.every((x) => Math.abs(x - 1) < 1e-8));
  assert.ok(d.contrast < 0.0001);
});
test("near duplicates share a cluster and fast edits favor motion", () => {
  const frames = [sample(1, 0.1, 0.03), sample(2, 0.11, 0.21), sample(3, 0.85)];
  assert.deepEqual(
    highlights(frames, 3, 1.6).map((x) => x.frame),
    [2, 3],
  );
  assert.deepEqual(
    highlights(frames, 3, -0.85).map((x) => x.frame),
    [1, 3],
  );
});
test("automatic edits stay in bounds for short sources and edge frames", () => {
  const sources = [
    { id: 0, frames: 9, samples: [sample(0, 0)] },
    { id: 1, frames: 310, samples: [sample(0, 0.1), sample(309, 0.9)] },
  ];
  for (const pace of ["Santai", "Normal", "Cepat"]) {
    const clips = autoEdit(sources, pace);
    assert.deepEqual(validateClips(clips, sources), clips);
    assert.equal(clips[0].length, 9);
    assert.equal(clips.at(-1).start + clips.at(-1).length, 310);
  }
});
test("no arbitrary clip references or extra properties are passed through", () => {
  const sources = [{ id: 0, frames: 40 }];
  const good = { id: 0, start: 0, length: 40 };
  for (const bad of [
    { start: -1 },
    { id: 2 },
    { length: 41 },
    { length: 0.5 },
    { length: 0 },
  ])
    assert.throws(() => validateClips([{ ...good, ...bad }], sources));
  assert.deepEqual(validateClips([{ ...good, src: "external" }], sources), [
    good,
  ]);
});
test("reject model output that invents indices, repeats or omits all shots", () => {
  for (const order of [[2], [0, 0], [], [-1], ["1"]])
    assert.throws(() => parsePlan(JSON.stringify({ order }), 2));
  assert.deepEqual(parsePlan('{"order":[1,0]}', 2), [1, 0]);
});
test("vision client sends thumbnails and validates response against a mock endpoint", async (t) => {
  let sent;
  const server = createServer(async (req, res) => {
    let data = "";
    for await (const chunk of req) data += chunk;
    sent = JSON.parse(data);
    res.end(
      JSON.stringify({
        choices: [{ message: { content: '{"order":[1,0]}' } }],
      }),
    );
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  t.after(() => server.close());
  const jpg = "data:image/jpeg;base64,QQ==";
  const result = await direct(
    { images: [jpg, jpg], prompt: "laut dulu" },
    {
      VISION_URL:
        "http://127.0.0.1:" + server.address().port + "/v1/chat/completions",
      VISION_MODEL: "mock",
    },
  );
  assert.deepEqual(result, [1, 0]);
  assert.equal(sent.model, "mock");
  assert.equal(
    sent.messages[0].content.filter((x) => x.type === "image_url").length,
    2,
  );
});
