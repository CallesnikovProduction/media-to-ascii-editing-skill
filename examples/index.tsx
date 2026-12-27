import type { CSSProperties, FC } from "react";
import {
  AbsoluteFill,
  Composition,
  interpolate,
  registerRoot,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { AsciiImage, AsciiVideo } from "../src/index.js";

const charset = " .:-=+*#%@";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const caption: CSSProperties = {
  position: "absolute",
  bottom: 30,
  color: "#d2dedb",
  font: "500 20px monospace",
  letterSpacing: "0.16em",
};

const TwoInks: FC = () => {
  const frame = useCurrentFrame();
  const intensity = interpolate(frame, [10, 42], [0, 1], clamp);
  const common = {
    src: staticFile("signal-study.svg"),
    columns: 125,
    charset,
    intensity,
    contrast: 1.12,
  };

  return (
    <AbsoluteFill style={{ backgroundColor: "#0a1214" }}>
      {/* Clip the layers without resizing them: both sample the same grid. */}
      <AbsoluteFill style={{ clipPath: "inset(0 50% 0 0)" }}>
        <AsciiImage {...common} colorMode="monochrome" ink="#b5e2d7" />
      </AbsoluteFill>
      <AbsoluteFill style={{ clipPath: "inset(0 0 0 50%)" }}>
        <AsciiImage {...common} colorMode="original" />
      </AbsoluteFill>
      <div style={{ ...caption, left: 42 }}>01 / MONOCHROME</div>
      <div style={{ ...caption, left: "calc(50% + 42px)" }}>02 / SOURCE COLOR</div>
    </AbsoluteFill>
  );
};

type SignalLockProps = { videoPath: string };

const SignalLock: FC<SignalLockProps> = ({ videoPath }) => {
  const frame = useCurrentFrame();
  const intensity = interpolate(frame, [18, 61], [0, 1], clamp);
  const glow = interpolate(frame, [53, 62, 82], [0, 0.42, 0.12], clamp);
  const columns = frame < 46 ? 42 : frame < 62 ? 72 : 110;

  if (!videoPath) {
    return (
      <AbsoluteFill
        style={{
          backgroundColor: "#0a1214",
          color: "#b5e2d7",
          font: "24px monospace",
          justifyContent: "center",
          padding: 80,
        }}
      >
        Put a clip at least five seconds long at public/local/footage.mp4, then
        set videoPath to local/footage.mp4 in Studio Props.
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill style={{ backgroundColor: "#0a1214" }}>
      <AsciiVideo
        src={staticFile(videoPath)}
        columns={columns}
        charset={charset}
        colorMode="original"
        contrast={1.18}
        saturation={0.82}
        intensity={intensity}
        glow={glow}
        muted
      />
    </AbsoluteFill>
  );
};

const Root: FC = () => (
  <>
    <Composition
      id="TwoInks"
      component={TwoInks}
      width={1440}
      height={900}
      fps={30}
      durationInFrames={105}
    />
    <Composition
      id="SignalLock"
      component={SignalLock}
      width={1280}
      height={720}
      fps={30}
      durationInFrames={144}
      defaultProps={{ videoPath: "" }}
    />
  </>
);

registerRoot(Root);
