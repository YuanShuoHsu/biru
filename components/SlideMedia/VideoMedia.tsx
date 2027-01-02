import { type ReactNode, type SyntheticEvent, useState } from "react";
import { useSwiper } from "swiper/react";

import MediaCover from "./MediaCover";
import { useHoldCarousel } from "./useHoldCarousel";

import VideoPlayer from "@/components/VideoPlayer";

import { styled } from "@mui/material/styles";

import { useInView } from "@/hooks/useInView";

const MediaBox = styled("div")({
  position: "absolute",
  inset: 0,
  overflow: "hidden",
});

interface VideoMediaProps {
  alt: string;
  decorative: boolean;
  href?: string | null;
  paced: boolean;
  preview: ReactNode;
  url: string;
}

const VideoMedia = ({
  alt,
  decorative,
  href,
  paced,
  preview,
  url,
}: VideoMediaProps) => {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [paused, setPaused] = useState(false);

  const { inView, ref } = useInView();
  const swiper = useSwiper();

  useHoldCarousel(paced && paused && inView);

  // 看過的影片留著同一個 <video>，輪播再轉回來時不重新下載
  if (inView && !loaded) setLoaded(true);
  if (!inView && paused) setPaused(false);

  // https://swiperjs.com/swiper-api#autoplay
  const matchAutoplay = ({
    currentTarget,
  }: SyntheticEvent<HTMLVideoElement>) => {
    const slide = currentTarget.closest(".swiper-slide");
    const { duration } = currentTarget;
    if (!slide || !Number.isFinite(duration)) return;

    slide.setAttribute(
      "data-swiper-autoplay",
      String(Math.ceil(duration * 1000)),
    );

    const { autoplay, activeIndex, slides } = swiper;
    if (slides[activeIndex] === slide && autoplay.running && !autoplay.paused)
      autoplay.start();
  };

  return (
    <MediaBox ref={ref}>
      {preview}
      {loaded && !failed && (
        <VideoPlayer
          alt={alt}
          decorative={decorative}
          fromStart={paced}
          isActive={inView}
          onError={() => setFailed(true)}
          onLoadedMetadata={paced ? matchAutoplay : undefined}
          onToggle={setPaused}
          url={url}
        />
      )}
      {href && <MediaCover href={href} label={alt} />}
    </MediaBox>
  );
};

export default VideoMedia;
