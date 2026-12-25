import { useSwiperSlide } from "swiper/react";

import MediaPreview from "./MediaPreview";
import ModelSlide from "./ModelSlide";
import VideoSlide from "./VideoSlide";

import type { GalleryMedia } from "@/utils/menus";

interface MediaSlideProps {
  alt: string;
  media: GalleryMedia;
}

const MediaSlide = ({ alt, media: { src, type, url } }: MediaSlideProps) => {
  const { isActive } = useSwiperSlide();

  if (!url) return <MediaPreview alt={alt} src={src} />;

  return type === "video" ? (
    <VideoSlide alt={alt} isActive={isActive} preview={src} url={url} />
  ) : (
    <ModelSlide alt={alt} isActive={isActive} preview={src} url={url} />
  );
};

export default MediaSlide;
