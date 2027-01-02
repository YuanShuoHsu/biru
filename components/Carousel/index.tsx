import { Children } from "react";
import type { Swiper as SwiperClass } from "swiper";
import { FreeMode, Keyboard, Pagination } from "swiper/modules";
import { Swiper, SwiperSlide, type SwiperProps } from "swiper/react";

import NavigationButton from "./NavigationButton";

import { ChevronLeft, ChevronRight } from "@mui/icons-material";
import { useMediaQuery } from "@mui/material";
import { styled } from "@mui/material/styles";

import "swiper/css";
import "swiper/css/free-mode";
import "swiper/css/navigation";
import "swiper/css/pagination";

const StyledSwiper = styled(Swiper)(({ theme }) => ({
  width: "100%",
  height: "100%",

  "--swiper-pagination-bullet-inactive-color": theme.vars.palette.text.primary,
  "--swiper-pagination-color": theme.vars.palette.primary.main,

  ".swiper-button-prev": {
    "&::after": {},
  },
  ".swiper-button-next": {
    "&::after": {},
  },

  // 圓點列佔滿整個寬度，會擋住下面的按鈕和 3D 模型
  ".swiper-pagination": {
    pointerEvents: "none",
  },

  ".swiper-pagination-bullet": {
    pointerEvents: "auto",
    transition: theme.transitions.create([
      "width",
      "background-color",
      "border-radius",
      "opacity",
    ]),
  },

  ".swiper-pagination-bullet-active": {
    "--swiper-pagination-bullet-border-radius": `${theme.shape.borderRadius}px`,
    "--swiper-pagination-bullet-width": theme.spacing(2),
  },
}));

const StyledSwiperSlide = styled(SwiperSlide)({
  height: "auto !important",
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
});

// 換頁動畫沒有真的開始（馬上又換回來）或被取消（MUI 套用主題時關掉 transition）時，
// Swiper 等不到 transitionend，就不再自動輪播
// https://developer.mozilla.org/en-US/docs/Web/API/Element/transitioncancel_event
const recoverMissedTransition = (swiper: SwiperClass) => {
  const { wrapperEl } = swiper;
  const recover = () => {
    if (swiper.animating && !wrapperEl.getAnimations().length)
      wrapperEl.dispatchEvent(new TransitionEvent("transitionend"));
  };
  // 排在 MUI 恢復 transition 的計時器之後，否則下一次換頁也沒有動畫
  const scheduleRecover = () => setTimeout(recover, 1);

  swiper.on("beforeTransitionStart", scheduleRecover);
  wrapperEl.addEventListener("transitioncancel", ({ target }) => {
    if (target === wrapperEl) scheduleRecover();
  });
};

const Carousel = ({
  autoplay,
  children,
  modules = [],
  navigation = false,
  ...props
}: SwiperProps) => {
  // https://mui.com/material-ui/react-use-media-query/#client-side-only-rendering
  const prefersReducedMotion = useMediaQuery(
    "(prefers-reduced-motion: reduce)",
    { noSsr: true },
  );

  return (
    <StyledSwiper
      autoplay={!prefersReducedMotion && autoplay}
      key={String(prefersReducedMotion)}
      freeMode={{
        sticky: true,
      }}
      grabCursor={true}
      keyboard={{
        enabled: true,
        pageUpDown: false,
      }}
      modules={[FreeMode, Keyboard, Pagination, ...modules]}
      navigation={
        navigation && {
          nextEl: ".custom-swiper-button-next",
          prevEl: ".custom-swiper-button-prev",
        }
      }
      onInit={recoverMissedTransition}
      pagination={{
        clickable: true,
      }}
      touchEventsTarget="container"
      {...props}
    >
      {Children.map(children, (child) => (
        <StyledSwiperSlide>{child}</StyledSwiperSlide>
      ))}
      {navigation && (
        <>
          <NavigationButton direction="next" icon={ChevronRight} />
          <NavigationButton direction="prev" icon={ChevronLeft} />
        </>
      )}
    </StyledSwiper>
  );
};

export default Carousel;
