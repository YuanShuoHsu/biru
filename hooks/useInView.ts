// https://react.dev/reference/react-dom/components/common#ref-callback

import { useCallback, useState } from "react";

const MIN_VISIBLE_RATIO = 0.1;

export const useInView = () => {
  const [inView, setInView] = useState(false);

  const ref = useCallback((element: HTMLElement | null) => {
    if (!element) return;

    // 輪播裡緊鄰畫面的頁面只碰到邊，isIntersecting 也會是 true
    const observer = new IntersectionObserver(
      (entries) =>
        setInView(entries.at(-1)!.intersectionRatio >= MIN_VISIBLE_RATIO),
      { threshold: MIN_VISIBLE_RATIO },
    );
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  return { inView, ref };
};
