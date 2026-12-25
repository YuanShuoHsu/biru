import dynamic from "next/dynamic";

import MediaPreview from "./MediaPreview";

import { styled } from "@mui/material/styles";

const ModelViewer = dynamic(() => import("@/components/ModelViewer"), {
  ssr: false,
});

const ViewerBox = styled("div")(({ theme }) => ({
  position: "absolute",
  inset: 0,
  backgroundColor: theme.palette.action.hover,
}));

interface ModelSlideProps {
  alt: string;
  isActive: boolean;
  preview: string;
  url: string;
}

const ModelSlide = ({ alt, isActive, preview, url }: ModelSlideProps) => {
  const image = <MediaPreview alt={alt} src={preview} />;

  // 手機只能同時開少數幾個 WebGL，只在滑到時才畫 3D
  return isActive ? (
    // https://swiperjs.com/swiper-api#param-noSwiping
    <ViewerBox className="swiper-no-swiping">
      <ModelViewer fallback={image} label={alt} loading={image} url={url} />
    </ViewerBox>
  ) : (
    image
  );
};

export default ModelSlide;
