import { useTranslations } from "next-intl";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import MediaPreview from "./MediaPreview";

import { PlayArrow, VolumeOff, VolumeUp } from "@mui/icons-material";
import { ButtonBase, IconButton, useMediaQuery } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useViewStore } from "@/providers/view-store-provider";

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

const PlayButton = styled(ButtonBase)(({ theme }) => ({
  position: "absolute",
  inset: 0,

  "&.Mui-focusVisible": {
    outline: `2px solid ${theme.vars.palette.primary.main}`,
    outlineOffset: "-2px",
  },
}));

const PlayIcon = styled(PlayArrow)(({ theme }) => ({
  padding: theme.spacing(1),
  backgroundColor: theme.vars.palette.background.paper,
  borderRadius: "50%",
  boxShadow: theme.shadows[2],
  color: theme.vars.palette.text.primary,
  fontSize: theme.spacing(7),
}));

const SoundButton = styled(IconButton)(({ theme }) => ({
  position: "absolute",
  right: theme.spacing(1),
  bottom: theme.spacing(1),
  zIndex: 1,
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

interface VideoSlideProps {
  alt: string;
  isActive: boolean;
  preview: string;
  url: string;
}

const VideoPlayer = ({
  alt,
  onError,
  url,
}: Pick<VideoSlideProps, "alt" | "url"> & { onError: () => void }) => {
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
  const [saveData] = useState(() => !!navigator.connection?.saveData);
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
  const start = useEffectEvent(() => {
    if (autoPlay) void play();
  });

  useEffect(() => {
    start();

    return drawBackdrop(videoRef.current!, canvasRef.current!);
  }, []);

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
        muted={muted}
        onError={onError}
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
      <PlayButton
        aria-label={tOrder(
          paused ? "menuItem.media.play" : "menuItem.media.pause",
        )}
        onClick={() => {
          if (paused) void play();
          else videoRef.current?.pause();
        }}
      >
        {paused && <PlayIcon />}
      </PlayButton>
      {withSound && (
        <SoundButton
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
        </SoundButton>
      )}
    </>
  );
};

const VideoSlide = ({ alt, isActive, preview, url }: VideoSlideProps) => {
  const [failed, setFailed] = useState(false);

  return (
    <>
      <MediaPreview alt={alt} blurred src={preview} />
      {isActive && !failed && (
        <VideoPlayer alt={alt} onError={() => setFailed(true)} url={url} />
      )}
    </>
  );
};

export default VideoSlide;
