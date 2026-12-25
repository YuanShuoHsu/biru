import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useState } from "react";

import MediaPreview from "./MediaPreview";
import { PlayButton, PlayIcon } from "./PlayButton";

import { styled } from "@mui/material/styles";

import { isSavingData } from "@/utils/media/isSavingData";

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
  // 開省流量時，點了才下載模型
  const [requested, setRequested] = useState(() => !isSavingData());

  const tOrder = useTranslations("order");

  const image = <MediaPreview alt={alt} src={preview} />;

  if (!requested)
    return (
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
