import type { ImageProps } from "next/image";

import MediaCover from "./MediaCover";
import ModelMedia from "./ModelMedia";
import VideoMedia from "./VideoMedia";

import MediaPreview from "@/components/MediaGallery/MediaPreview";

import type { Banner } from "@/types/banners";

interface SlideMediaProps
  extends Pick<Banner, "mediaType" | "mediaUrl">,
    Pick<ImageProps, "fetchPriority" | "loading" | "sizes"> {
  alt: string;
  decorative?: boolean;
  href?: string | null;
  imageUrl: string;
  paced?: boolean;
}

const SlideMedia = ({
  alt,
  decorative = false,
  href,
  imageUrl,
  mediaType,
  mediaUrl,
  paced = false,
  ...props
}: SlideMediaProps) => {
  const preview = (
    <MediaPreview
      {...props}
      alt={alt}
      blurred={mediaType === "video"}
      src={imageUrl}
    />
  );

  if (!mediaUrl)
    return (
      <>
        {preview}
        {href && <MediaCover href={href} label={alt} />}
      </>
    );

  return mediaType === "video" ? (
    <VideoMedia
      alt={alt}
      decorative={decorative}
      href={href}
      paced={paced}
      preview={preview}
      url={mediaUrl}
    />
  ) : (
    <ModelMedia
      alt={alt}
      decorative={decorative}
      href={href}
      paced={paced}
      preview={preview}
      url={mediaUrl}
    />
  );
};

export default SlideMedia;
