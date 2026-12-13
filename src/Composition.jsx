import React from "react";
import {
  AbsoluteFill,
  OffthreadVideo,
  Sequence,
  Audio,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { layout, clamp } from "./engine.mjs";
const url = (src) => (src.startsWith("demo/") ? staticFile(src) : src);
const smooth = (t) => t * t * (3 - 2 * t);
function Shot({ item, effect, sound }) {
  const f = useCurrentFrame(),
    { width } = useVideoConfig();
  const { enter, exit, length } = item;
  const up = enter ? smooth(clamp((f + 0.5) / enter, 0, 1)) : 1;
  const down = exit ? smooth(clamp((length - f - 0.5) / exit, 0, 1)) : 1;
  const blur =
    effect === "Fade blur" ? Math.max(1 - up, 1 - down) * width * 0.012 : 0;
  // The outgoing layer stays opaque below the next layer, avoiding a dip to black.
  return (
    <AbsoluteFill
      style={{
        opacity: up,
        filter: blur ? "blur(" + blur + "px)" : undefined,
        transform: "scale(" + (1 + (6 * blur) / width) + ")",
      }}
    >
      <OffthreadVideo
        src={url(item.src)}
        trimBefore={item.start}
        muted={!sound}
        volume={(frame) =>
          Math.min(
            1,
            enter ? (frame + 0.5) / enter : 1,
            exit ? (length - frame - 0.5) / exit : 1,
          )
        }
        style={{ width: "100%", height: "100%", objectFit: "cover" }}
      />
    </AbsoluteFill>
  );
}
export function Montage({ clips, effect, sound, music, volume }) {
  const { items, total } = layout(clips, effect);
  return (
    <AbsoluteFill style={{ backgroundColor: "#08090a", overflow: "hidden" }}>
      {items.map((item, i) => (
        <Sequence
          key={i + "-" + item.src}
          name={"Shot " + (i + 1)}
          from={item.from}
          durationInFrames={item.length}
          premountFor={12}
        >
          <Shot item={item} effect={effect} sound={sound} />
        </Sequence>
      ))}
      {music && volume > 0 && (
        <Audio
          src={url(music)}
          volume={(f) => volume * Math.min(1, (f + 1) / 6, (total - f) / 18)}
        />
      )}
    </AbsoluteFill>
  );
}
