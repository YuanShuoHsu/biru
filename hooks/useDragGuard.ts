import { type MouseEvent, type PointerEvent, useRef } from "react";

const MAX_CLICK_DISTANCE = 5;

export const useDragGuard = () => {
  const pressedAtRef = useRef({ x: 0, y: 0 });

  const press = ({ clientX, clientY }: PointerEvent) => {
    pressedAtRef.current = { x: clientX, y: clientY };
  };

  // 鍵盤觸發的 click 沒有座標，detail 是 0
  const isDrag = ({ clientX, clientY, detail }: MouseEvent) => {
    const { x, y } = pressedAtRef.current;

    return (
      detail > 0 && Math.hypot(clientX - x, clientY - y) > MAX_CLICK_DISTANCE
    );
  };

  return { isDrag, press };
};
