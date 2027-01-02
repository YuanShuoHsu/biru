// https://swiperjs.com/react#thumbs

import { useTranslations } from "next-intl";
import Image from "next/image";
import { useState } from "react";
import type { Swiper as SwiperClass } from "swiper";
import { Navigation, Thumbs } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";

import MediaSlide from "./MediaSlide";

import Carousel from "@/components/Carousel";

import { PlayCircle, RestaurantMenu, ViewInAr } from "@mui/icons-material";
import { Box, ButtonBase } from "@mui/material";
import { type Theme, styled } from "@mui/material/styles";

import type { GalleryMedia } from "@/utils/menus";

const EmptyBox = styled(Box)(({ theme }) => ({
  width: "100%",
  backgroundColor: theme.vars.palette.action.hover,
  borderRadius: theme.shape.borderRadius,
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
  aspectRatio: "16/9",
}));

const StyledRestaurantMenu = styled(RestaurantMenu)(({ theme }) => ({
  fontSize: theme.spacing(6),
}));

const CarouselBox = styled(Box)(({ theme }) => ({
  width: "100%",
  borderRadius: theme.shape.borderRadius,
  overflow: "hidden",
}));

// 和首頁橫幅同色：彈窗的底色不同，要先鋪頁面的底色再疊上去
const getMediaBackground = ({ vars: { palette } }: Theme) => ({
  backgroundColor: palette.background.default,
  backgroundImage: `linear-gradient(${palette.action.hover}, ${palette.action.hover})`,
});

const SlideBox = styled(Box)(({ theme }) => ({
  ...getMediaBackground(theme),
  position: "relative",
  width: "100%",
  aspectRatio: "16/9",
  overflow: "hidden",
}));

const ThumbsSwiper = styled(Swiper)(({ theme }) => ({
  width: "100%",
  flexShrink: 0,

  ".swiper-slide": {
    width: `${theme.spacing(9)} !important`,
  },
}));

const ThumbButton = styled(ButtonBase)(({ theme }) => ({
  ...getMediaBackground(theme),
  position: "relative",
  display: "block",
  width: "100%",
  borderRadius: theme.shape.borderRadius,
  aspectRatio: "16/9",
  overflow: "hidden",
  opacity: 0.5,
  transition: theme.transitions.create("opacity"),

  ".swiper-slide-thumb-active &": {
    opacity: 1,
  },

  "&.Mui-focusVisible": {
    outline: `2px solid ${theme.vars.palette.primary.main}`,
    outlineOffset: "-2px",
  },
}));

const TypeBadge = styled("span")(({ theme }) => ({
  position: "absolute",
  right: theme.spacing(0.5),
  bottom: theme.spacing(0.5),
  display: "flex",
  backgroundColor: theme.vars.palette.background.paper,
  borderRadius: "50%",
  color: theme.vars.palette.text.primary,
  fontSize: theme.typography.body1.fontSize,
}));

interface MediaGalleryProps {
  media: GalleryMedia[];
  onSwiper: (swiper: SwiperClass) => void;
  swiper: SwiperClass | null;
}

const MediaGallery = ({ media, onSwiper, swiper }: MediaGalleryProps) => {
  const [thumbsSwiper, setThumbsSwiper] = useState<SwiperClass | null>(null);

  const tOrder = useTranslations("order");

  const altOf = ({ name, position, total, type }: GalleryMedia) => {
    const label =
      total > 1
        ? tOrder("menuItem.media.position", { name, position, total })
        : name;

    return type === "image"
      ? label
      : tOrder(`menuItem.media.${type}Label`, { label });
  };

  if (media.length === 0)
    return (
      <EmptyBox>
        <StyledRestaurantMenu color="disabled" />
      </EmptyBox>
    );

  return (
    <>
      <CarouselBox>
        <Carousel
          freeMode={false}
          modules={[Navigation, Thumbs]}
          navigation
          onSwiper={onSwiper}
          pagination={false}
          thumbs={{ swiper: thumbsSwiper }}
        >
          {media.map((item) => (
            <SlideBox data-image-key={item.key} key={item.key}>
              <MediaSlide alt={altOf(item)} media={item} />
            </SlideBox>
          ))}
        </Carousel>
      </CarouselBox>
      {/* 主輪播只會連結第一個縮圖列，只有一個時要藏起來而不是卸載 */}
      <ThumbsSwiper
        hidden={media.length === 1}
        onSwiper={setThumbsSwiper}
        slidesPerView="auto"
        spaceBetween={8}
        watchSlidesProgress
      >
        {media.map((item, index) => (
          <SwiperSlide key={item.key}>
            <ThumbButton
              aria-label={altOf(item)}
              onClick={() => swiper?.slideTo(index)}
            >
              <Image
                alt=""
                draggable={false}
                fill
                sizes="72px"
                src={item.src}
                style={{ objectFit: "cover" }}
              />
              {item.type !== "image" && (
                <TypeBadge>
                  {item.type === "video" ? (
                    <PlayCircle fontSize="inherit" />
                  ) : (
                    <ViewInAr fontSize="inherit" />
                  )}
                </TypeBadge>
              )}
            </ThumbButton>
          </SwiperSlide>
        ))}
      </ThumbsSwiper>
    </>
  );
};

export default MediaGallery;
