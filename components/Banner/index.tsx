"use client";

import { useTranslations } from "next-intl";
import { Autoplay, Mousewheel, Navigation } from "swiper/modules";

import Carousel from "@/components/Carousel";
import ModelStage from "@/components/ModelStage";
import SlideMedia from "@/components/SlideMedia";

import { ViewCarousel } from "@mui/icons-material";
import { Box } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { Banner as BannerType } from "@/types/banners";

const StyledBox = styled(Box)(({ theme }) => ({
  position: "relative",
  width: "100%",
  aspectRatio: "4/3",
  backgroundColor: theme.vars.palette.action.hover,
  display: "flex",
  flexDirection: "column",
  justifyContent: "center",
  alignItems: "center",

  [theme.breakpoints.up("sm")]: {
    aspectRatio: "16/9",
  },
}));

const SlideBox = styled(Box)({
  position: "relative",
  width: "100%",
  height: "100%",
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
});

const StyledViewCarousel = styled(ViewCarousel)(({ theme }) => ({
  fontSize: theme.spacing(8),
}));

interface BannerProps {
  banners: BannerType[];
}

const Banner = ({ banners }: BannerProps) => {
  const t = useTranslations("home");

  const isSlideshow = banners.length > 1;

  return (
    <StyledBox>
      {banners.length ? (
        <ModelStage>
          <Carousel
            autoplay={
              isSlideshow && {
                delay: 2500,
                disableOnInteraction: false,
                pauseOnMouseEnter: true,
              }
            }
            loop={isSlideshow}
            modules={[Autoplay, Mousewheel, Navigation]}
            mousewheel={{ forceToAxis: true }}
            navigation={isSlideshow}
            slidesPerView={1}
            spaceBetween={0}
          >
            {banners.map(
              ({ alt, id, imageUrl, mediaType, mediaUrl, url }, index) => (
                <SlideBox key={id}>
                  {imageUrl ? (
                    <SlideMedia
                      alt={alt || t("banner.slide", { index: index + 1 })}
                      href={url}
                      imageUrl={imageUrl}
                      mediaType={mediaType}
                      mediaUrl={mediaUrl}
                      paced
                      sizes="(min-width: 1200px) 1200px, 100vw"
                      {...(index === 0 && {
                        fetchPriority: "high",
                        loading: "eager",
                      })}
                    />
                  ) : (
                    <StyledViewCarousel color="disabled" />
                  )}
                </SlideBox>
              ),
            )}
          </Carousel>
        </ModelStage>
      ) : (
        <StyledViewCarousel color="disabled" />
      )}
    </StyledBox>
  );
};

export default Banner;
