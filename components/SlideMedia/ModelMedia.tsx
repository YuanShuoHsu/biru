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

import MediaCover from "./MediaCover";
import { useHoldCarousel } from "./useHoldCarousel";

import MediaControls from "@/components/MediaControls";
import { useModelStage } from "@/components/ModelStage";

import { styled } from "@mui/material/styles";

import { useInView } from "@/hooks/useInView";
import { useModelRotation } from "@/hooks/useModelRotation";

import { canUseWebgl } from "@/utils/media/canUseWebgl";
import { isSavingData } from "@/utils/media/isSavingData";

const AUTOPLAY_RESUME_DELAY = 1500;
const MAX_CLICK_DISTANCE = 5;

const MediaBox = styled("div")({
  position: "absolute",
  inset: 0,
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

interface ModelMediaProps {
  alt: string;
  decorative: boolean;
  href?: string | null;
  paced: boolean;
  preview: ReactNode;
  url: string;
}

const ModelMedia = ({
  alt,
  decorative,
  href,
  paced,
  preview,
  url,
}: ModelMediaProps) => {
  const coverRef = useRef<HTMLAnchorElement & HTMLDivElement>(null);
  const pressedAtRef = useRef({ x: 0, y: 0 });
  const resumeTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  const [broken, setBroken] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [requested, setRequested] = useState(false);
  const [touched, setTouched] = useState(false);

  const id = useId();
  const { inView, ref } = useInView();
  const { failed, rotate, show } = useModelStage();
  const [rotating, setRotating] = useModelRotation();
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
      setRotating(null);
    };
  }, [id, setRotating, show, shown, url]);

  useHoldCarousel(touched || (paced && shown && !rotating));

  useEffect(() => {
    if (shown) rotate(id, rotating);
  }, [id, rotate, rotating, shown]);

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
    setTouched(true);
  };

  const handlePointerEnd = () => {
    clearTimeout(resumeTimerRef.current);
    resumeTimerRef.current = setTimeout(
      () => setTouched(false),
      AUTOPLAY_RESUME_DELAY,
    );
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
      {available && (
        <MediaControls
          decorative={decorative}
          label={shown ? undefined : tOrder("menuItem.media.viewModel")}
          onToggle={() => (shown ? setRotating(!rotating) : setRequested(true))}
          playing={shown && rotating}
          type="model"
        />
      )}
    </MediaBox>
  );
};

export default ModelMedia;
