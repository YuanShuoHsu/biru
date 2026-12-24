import { flushSync } from "react-dom";
import type { Swiper as SwiperClass } from "swiper";

const imageKeysOf = ({ slides }: SwiperClass) =>
  slides.map(
    (slide) =>
      slide.querySelector<HTMLElement>("[data-image-key]")?.dataset.imageKey,
  );

// https://react.dev/reference/react-dom/flushSync
// 新頁面要先畫出來才滑得過去，所以同步更新
export const updateGallery = (
  swiper: SwiperClass | null,
  update: () => void,
) => {
  if (!swiper || swiper.destroyed) {
    update();

    return;
  }

  const before = imageKeysOf(swiper);
  const activeKey = before[swiper.activeIndex];

  flushSync(update);

  if (swiper.destroyed) return;

  const after = imageKeysOf(swiper);
  const addedIndex = after.findIndex((key) => !before.includes(key));
  if (addedIndex >= 0) swiper.slideTo(addedIndex);
  else swiper.slideTo(Math.max(after.indexOf(activeKey), 0), 0);
};
