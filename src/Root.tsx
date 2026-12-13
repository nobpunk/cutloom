import React from "react";
import { Composition } from "remotion";
import { Montage } from "./Composition";
import { formats, layout, fps } from "./engine.mjs";
export const RemotionRoot = () => (
  <Composition
    id="Cutloom"
    component={Montage}
    defaultProps={{
      clips: [
        { src: "demo/0.mp4", start: 0, length: 102 },
        { src: "demo/1.mp4", start: 0, length: 102 },
        { src: "demo/2.mp4", start: 0, length: 102 },
        { src: "demo/3.mp4", start: 0, length: 102 },
      ],
      effect: "Fade blur",
      format: "16:9",
      sound: false,
      music: "demo/afterglow.mp3",
      volume: 0.55,
    }}
    durationInFrames={372}
    fps={fps}
    width={1280}
    height={720}
    calculateMetadata={({ props }) => {
      const [width, height] = formats[props.format];
      return {
        width,
        height,
        durationInFrames: layout(props.clips, props.effect).total,
      };
    }}
  />
);
