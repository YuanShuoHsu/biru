import { useTranslations } from "next-intl";
import {
  type ReactEventHandler,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";

import { PlayButton, PlayIcon } from "./PlayButton";

import { Pause, PlayArrow, VolumeOff, VolumeUp } from "@mui/icons-material";
import { IconButton, Stack, useMediaQuery } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useViewStore } from "@/providers/view-store-provider";

import { isSavingData } from "@/utils/media/isSavingData";

const BACKDROP_WIDTH = 64;
const BACKDROP_HEIGHT = 36;

const BackdropCanvas = styled("canvas")(({ theme }) => ({
  position: "absolute",
  inset: 0,
  width: "100%",
  height: "100%",
  filter: `blur(${theme.spacing(2)})`,
  transform: "scale(1.2)",
}));

const StyledVideo = styled("video")({
  position: "absolute",
  inset: 0,
  width: "100%",
  height: "100%",
  objectFit: "contain",
});

const ControlStack = styled(Stack, {
  shouldForwardProp: (prop) => prop !== "compact",
})<{ compact: boolean }>(({ compact, theme }) => ({
  position: "absolute",
  right: theme.spacing(1),
  [compact ? "top" : "bottom"]: theme.spacing(1),
  zIndex: 2,
}));

const ControlButton = styled(IconButton)(({ theme }) => ({
  backgroundColor: theme.vars.palette.background.paper,
  boxShadow: theme.shadows[2],

  "&:hover": { backgroundColor: theme.vars.palette.background.paper },
}));

// 沒有標準的屬性可以判斷影片有沒有聲音，三種瀏覽器各有自己的
// https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/audioTracks
const hasSound = (
  video: HTMLVideoElement & {
    audioTracks?: { length: number };
    mozHasAudio?: boolean;
    webkitAudioDecodedByteCount?: number;
  },
) =>
  !!(
    video.mozHasAudio ||
    video.webkitAudioDecodedByteCount ||
    video.audioTracks?.length
  );

// https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/requestVideoFrameCallback
const drawBackdrop = (video: HTMLVideoElement, canvas: HTMLCanvasElement) => {
  if (!("requestVideoFrameCallback" in video)) return () => {};

  const context = canvas.getContext("2d");
  const draw = () => {
    const { videoHeight, videoWidth } = video;
    const scale = Math.max(
      canvas.width / videoWidth,
      canvas.height / videoHeight,
    );
    const width = videoWidth * scale;
    const height = videoHeight * scale;
    context?.drawImage(
      video,
      (canvas.width - width) / 2,
      (canvas.height - height) / 2,
      width,
      height,
    );
    callbackId = video.requestVideoFrameCallback(draw);
  };
  let callbackId = video.requestVideoFrameCallback(draw);

  return () => video.cancelVideoFrameCallback(callbackId);
};

interface VideoPlayerProps {
  alt: string;
  compact?: boolean;
  decorative?: boolean;
  fromStart?: boolean;
  isActive?: boolean;
  onError: () => void;
  onLoadedMetadata?: ReactEventHandler<HTMLVideoElement>;
  url: string;
}

const VideoPlayer = ({
  alt,
  compact = false,
  decorative = false,
  fromStart = false,
  isActive = true,
  onError,
  onLoadedMetadata,
  url,
}: VideoPlayerProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const [paused, setPaused] = useState(true);
  const [withSound, setWithSound] = useState(false);

  const { muted, setMuted } = useViewStore((state) => state);

  // https://mui.com/material-ui/react-use-media-query/#client-side-only-rendering
  const prefersReducedMotion = useMediaQuery(
    "(prefers-reduced-motion: reduce)",
    { noSsr: true },
  );
  const [saveData] = useState(isSavingData);
  const autoPlay = !prefersReducedMotion && !saveData;

  const tOrder = useTranslations("order");

  const play = async () => {
    const video = videoRef.current;
    if (!video) return;

    try {
      await video.play();
    } catch (error) {
      // 瀏覽器不准有聲音的影片自己播放時，改成靜音再播
      if (
        video.muted ||
        !(error instanceof DOMException && error.name === "NotAllowedError")
      )
        return;

      setMuted(true);
      video.muted = true;
      await video.play().catch(() => {});
    }
  };

  // 手機不會先下載影片，等不到 canplay，所以一滑到就播
  // https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay
  const start = useEffectEvent((video: HTMLVideoElement) => {
    if (fromStart) video.currentTime = 0;
    if (autoPlay) void play();
  });

  useEffect(() => {
    const video = videoRef.current;
    if (!isActive || !video) return;

    start(video);

    return () => video.pause();
  }, [isActive]);

  useEffect(() => drawBackdrop(videoRef.current!, canvasRef.current!), []);

  const toggle = () => {
    if (paused) void play();
    else videoRef.current?.pause();
  };

  const playLabel = tOrder(
    paused ? "menuItem.media.play" : "menuItem.media.pause",
  );
  const tabIndex = decorative ? -1 : undefined;

  return (
    <>
      <BackdropCanvas
        aria-hidden
        height={BACKDROP_HEIGHT}
        ref={canvasRef}
        width={BACKDROP_WIDTH}
      />
      <StyledVideo
        aria-label={alt}
        loop
        muted={decorative || muted}
        onError={onError}
        onLoadedMetadata={onLoadedMetadata}
        onPause={() => setPaused(true)}
        onPlay={() => setPaused(false)}
        onTimeUpdate={({ currentTarget }) =>
          setWithSound(hasSound(currentTarget))
        }
        playsInline
        preload={autoPlay ? "auto" : "none"}
        ref={videoRef}
        src={url}
      />
      {!compact && (
        <PlayButton aria-label={playLabel} onClick={toggle}>
          {paused && <PlayIcon />}
        </PlayButton>
      )}
      <ControlStack compact={compact} direction="row" spacing={1}>
        {compact && (
          <ControlButton
            aria-label={playLabel}
            onClick={toggle}
            size="small"
            tabIndex={tabIndex}
          >
            {paused ? (
              <PlayArrow fontSize="inherit" />
            ) : (
              <Pause fontSize="inherit" />
            )}
          </ControlButton>
        )}
        {withSound && !decorative && (
          <ControlButton
            aria-label={tOrder(
              muted ? "menuItem.media.unmute" : "menuItem.media.mute",
            )}
            onClick={() => setMuted(!muted)}
            size="small"
          >
            {muted ? (
              <VolumeOff fontSize="inherit" />
            ) : (
              <VolumeUp fontSize="inherit" />
            )}
          </ControlButton>
        )}
      </ControlStack>
    </>
  );
};

export default VideoPlayer;
