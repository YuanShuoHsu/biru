import { useState } from "react";

import MediaPreview from "./MediaPreview";

import VideoPlayer from "@/components/VideoPlayer";

interface VideoSlideProps {
  alt: string;
  isActive: boolean;
  preview: string;
  url: string;
}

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
