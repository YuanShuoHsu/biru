// https://swiperjs.com/react#thumbs

import { useTranslations } from "next-intl";
import Image from "next/image";
import { useState } from "react";
import type { Swiper as SwiperClass } from "swiper";
import { Navigation, Thumbs } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";

import Carousel from "@/components/Carousel";

import { RestaurantMenu } from "@mui/icons-material";
import { Box, ButtonBase } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { GalleryImage } from "@/utils/menus";

const EmptyBox = styled(Box)(({ theme }) => ({
  width: "100%",
  backgroundColor: theme.palette.action.hover,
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

const SlideBox = styled(Box)(({ theme }) => ({
  position: "relative",
  width: "100%",
  backgroundColor: theme.palette.action.hover,
  aspectRatio: "16/9",
}));

const ThumbsSwiper = styled(Swiper)(({ theme }) => ({
  width: "100%",
  flexShrink: 0,

  "&[hidden]": {
    display: "none",
  },

  ".swiper-slide": {
    width: theme.spacing(9),
    opacity: 0.5,
    transition: theme.transitions.create("opacity"),
  },

  ".swiper-slide-thumb-active": {
    opacity: 1,
  },
}));

const ThumbButton = styled(ButtonBase)(({ theme }) => ({
  position: "relative",
  display: "block",
  width: "100%",
  backgroundColor: theme.palette.action.hover,
  borderRadius: theme.shape.borderRadius,
  aspectRatio: "16/9",
  overflow: "hidden",

  "&.Mui-focusVisible": {
    outline: `2px solid ${theme.vars.palette.primary.main}`,
    outlineOffset: "-2px",
  },
}));

interface MediaGalleryProps {
  images: GalleryImage[];
  onSwiper: (swiper: SwiperClass) => void;
  swiper: SwiperClass | null;
}

const MediaGallery = ({ images, onSwiper, swiper }: MediaGalleryProps) => {
  const [thumbsSwiper, setThumbsSwiper] = useState<SwiperClass | null>(null);

  const tOrder = useTranslations("order");

  const altOf = ({ name, position, total }: GalleryImage) =>
    total > 1
      ? tOrder("menuItem.imagePosition", { name, position, total })
      : name;

  if (images.length === 0)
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
          {images.map((image) => (
            <SlideBox data-image-key={image.key} key={image.key}>
              <Image
                alt={altOf(image)}
                draggable={false}
                fill
                sizes="(min-width: 600px) 600px, 100vw"
                src={image.src}
                style={{ objectFit: "cover" }}
              />
            </SlideBox>
          ))}
        </Carousel>
      </CarouselBox>
      {/* 主輪播只會連結第一個縮圖列，只有一張圖時要藏起來而不是卸載 */}
      <ThumbsSwiper
        hidden={images.length === 1}
        onSwiper={setThumbsSwiper}
        slidesPerView="auto"
        spaceBetween={8}
        watchSlidesProgress
      >
        {images.map((image, index) => (
          <SwiperSlide key={image.key}>
            <ThumbButton
              aria-label={altOf(image)}
              onClick={() => swiper?.slideTo(index)}
            >
              <Image
                alt=""
                draggable={false}
                fill
                sizes="72px"
                src={image.src}
                style={{ objectFit: "cover" }}
              />
            </ThumbButton>
          </SwiperSlide>
        ))}
      </ThumbsSwiper>
    </>
  );
};

export default MediaGallery;
