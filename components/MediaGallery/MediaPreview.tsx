import Image, { type ImageProps } from "next/image";

import { styled } from "@mui/material/styles";

const BlurredImage = styled(Image)(({ theme }) => ({
  objectFit: "cover",
  filter: `blur(${theme.spacing(2)})`,
  transform: "scale(1.2)",
}));

interface MediaPreviewProps
  extends Pick<ImageProps, "alt" | "fetchPriority" | "loading" | "sizes"> {
  blurred?: boolean;
  src: string;
}

const SIZES = "(min-width: 600px) 600px, 100vw";

// 直式影片左右會留白，用同一張圖模糊後鋪滿
const MediaPreview = ({
  alt,
  blurred = false,
  sizes = SIZES,
  src,
  ...props
}: MediaPreviewProps) => (
  <>
    {blurred && (
      <BlurredImage alt="" draggable={false} fill sizes="64px" src={src} />
    )}
    <Image
      {...props}
      alt={alt}
      draggable={false}
      fill
      sizes={sizes}
      src={src}
      style={{ objectFit: blurred ? "contain" : "cover" }}
    />
  </>
);

export default MediaPreview;
