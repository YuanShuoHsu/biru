// https://swiperjs.com/swiper-api#autoplay-methods

import { useEffect } from "react";
import { useSwiper } from "swiper/react";

export const useHoldCarousel = (held: boolean) => {
  const swiper = useSwiper();

  useEffect(() => {
    if (!held || !swiper.autoplay.running) return;

    // pause() 在換頁動畫結束或滑鼠移開時會自己恢復，所以用 stop()
    swiper.autoplay.stop();

    return () => {
      if (swiper.destroyed) return;

      swiper.autoplay.start();
      // 觸控點過後 :hover 會留著，只有滑鼠才算
      if (matchMedia("(hover: hover)").matches && swiper.el.matches(":hover"))
        swiper.autoplay.pause();
    };
  }, [held, swiper]);
};
