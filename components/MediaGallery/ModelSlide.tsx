import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useState } from "react";

import MediaPreview from "./MediaPreview";

import { PlayButton, PlayIcon } from "@/components/VideoPlayer/PlayButton";

import { styled } from "@mui/material/styles";

import { isSavingData } from "@/utils/media/isSavingData";

const ModelViewer = dynamic(() => import("@/components/ModelViewer"), {
  ssr: false,
});

const ViewerBox = styled("div")(({ theme }) => ({
  position: "absolute",
  inset: 0,
  backgroundColor: theme.vars.palette.action.hover,
}));

interface ModelSlideProps {
  alt: string;
  isActive: boolean;
  preview: string;
  url: string;
}

const ModelSlide = ({ alt, isActive, preview, url }: ModelSlideProps) => {
  // 開省流量時，點了才下載模型
  const [requested, setRequested] = useState(() => !isSavingData());

  const tOrder = useTranslations("order");

  const image = <MediaPreview alt={alt} src={preview} />;

  // 手機只能同時開少數幾個 WebGL，只在滑到時才畫 3D
  if (!isActive) return image;

  return requested ? (
    // https://swiperjs.com/swiper-api#param-noSwiping
    <ViewerBox className="swiper-no-swiping">
      <ModelViewer fallback={image} label={alt} loading={image} url={url} />
    </ViewerBox>
  ) : (
    <>
      {image}
      <PlayButton
        aria-label={tOrder("menuItem.media.viewModel")}
        onClick={() => setRequested(true)}
      >
        <PlayIcon />
      </PlayButton>
    </>
  );
};

export default ModelSlide;
