import { useTranslations } from "next-intl";
import {
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { useSwiper } from "swiper/react";

import MediaCover from "./MediaCover";

import { useModelStage } from "@/components/ModelStage";
import { PlayButton, PlayIcon } from "@/components/VideoPlayer/PlayButton";

import { styled } from "@mui/material/styles";

import { useInView } from "@/hooks/useInView";

import { canUseWebgl } from "@/utils/media/canUseWebgl";
import { isSavingData } from "@/utils/media/isSavingData";

const AUTOPLAY_RESUME_DELAY = 1500;
const MAX_CLICK_DISTANCE = 5;

const MediaBox = styled("div")({
  position: "absolute",
  inset: 0,

  // OrbitControls 會寫成 none，手指就不能從模型上捲動頁面
  ".swiper-no-swiping": {
    touchAction: "pan-y !important",
  },
});

const PreviewBox = styled("div", {
  shouldForwardProp: (prop) => prop !== "hidden",
})<{ hidden: boolean }>(({ hidden, theme }) => ({
  position: "absolute",
  inset: 0,
  overflow: "hidden",
  opacity: hidden ? 0 : 1,
  transition: theme.transitions.create("opacity"),
}));

const DragBox = styled("div")({
  position: "absolute",
  inset: 0,
  cursor: "grab",
});

const RequestButton = styled(PlayButton)({ zIndex: 2 });

interface ModelMediaProps {
  alt: string;
  decorative: boolean;
  href?: string | null;
  preview: ReactNode;
  url: string;
}

const ModelMedia = ({
  alt,
  decorative,
  href,
  preview,
  url,
}: ModelMediaProps) => {
  const coverRef = useRef<HTMLAnchorElement & HTMLDivElement>(null);
  const pressedAtRef = useRef({ x: 0, y: 0 });
  const resumeTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const stoppedRef = useRef(false);

  const [broken, setBroken] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [requested, setRequested] = useState(false);

  const id = useId();
  const { inView, ref } = useInView();
  const { failed, show } = useModelStage();
  const swiper = useSwiper();
  const tOrder = useTranslations("order");

  const available = inView && !broken && !failed && canUseWebgl();
  // 開省流量時，點了才下載模型
  const shown = available && (requested || !isSavingData());

  useEffect(() => {
    if (!shown) return;

    const hide = show({
      element: coverRef.current!,
      id,
      onError: () => setBroken(true),
      onReady: () => setIsReady(true),
      url,
    });

    return () => {
      hide();
      setIsReady(false);
    };
  }, [id, show, shown, url]);

  useEffect(() => () => clearTimeout(resumeTimerRef.current), []);

  const handlePointerDown = ({
    clientX,
    clientY,
    pointerType,
  }: PointerEvent) => {
    pressedAtRef.current = { x: clientX, y: clientY };
    // 滑鼠移上來時 Swiper 已經暫停了
    if (pointerType === "mouse" || !isReady) return;

    clearTimeout(resumeTimerRef.current);
    if (!swiper.autoplay.running) return;

    // pause() 在換頁動畫結束時會自己恢復，所以用 stop()
    swiper.autoplay.stop();
    stoppedRef.current = true;
  };

  const handlePointerEnd = () => {
    if (!stoppedRef.current) return;

    clearTimeout(resumeTimerRef.current);
    resumeTimerRef.current = setTimeout(() => {
      stoppedRef.current = false;
      swiper.autoplay.start();
    }, AUTOPLAY_RESUME_DELAY);
  };

  const handleClick = (event: MouseEvent) => {
    const { x, y } = pressedAtRef.current;
    if (
      event.detail &&
      Math.hypot(event.clientX - x, event.clientY - y) > MAX_CLICK_DISTANCE
    )
      event.preventDefault();
  };

  const coverProps = {
    // https://swiperjs.com/swiper-api#param-noSwiping
    className: isReady ? "swiper-no-swiping" : undefined,
    onPointerCancel: handlePointerEnd,
    onPointerDown: handlePointerDown,
    onPointerUp: handlePointerEnd,
    ref: coverRef,
  };

  return (
    <MediaBox ref={ref}>
      <PreviewBox hidden={isReady && !failed}>{preview}</PreviewBox>
      {href ? (
        <MediaCover
          {...coverProps}
          href={href}
          label={alt}
          onClick={handleClick}
        />
      ) : (
        <DragBox {...coverProps} />
      )}
      {available && !shown && (
        <RequestButton
          aria-label={tOrder("menuItem.media.viewModel")}
          onClick={() => setRequested(true)}
          tabIndex={decorative ? -1 : undefined}
        >
          <PlayIcon />
        </RequestButton>
      )}
    </MediaBox>
  );
};

export default ModelMedia;
