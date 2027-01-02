import dynamic from "next/dynamic";
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

const ModelCanvas = dynamic(() => import("./ModelCanvas"), { ssr: false });

export interface ModelView {
  autoRotate?: boolean;
  element: HTMLElement;
  id: string;
  onError: () => void;
  onReady: () => void;
  url: string;
}

const ModelStageContext = createContext<{
  failed: boolean;
  rotate: (id: string, autoRotate: boolean) => void;
  show: (view: ModelView) => () => void;
} | null>(null);

export const useModelStage = () => {
  const stage = useContext(ModelStageContext);
  if (!stage) throw new Error("useModelStage must be used within ModelStage");

  return stage;
};

// 手機只能同時開少數幾個 WebGL，同一個輪播裡的模型共用一個 <Canvas>
const ModelStage = ({ children }: { children: ReactNode }) => {
  const [failed, setFailed] = useState(false);
  const [opened, setOpened] = useState(false);
  const [views, setViews] = useState<ModelView[]>([]);

  const rotate = useCallback(
    (id: string, autoRotate: boolean) =>
      setViews((views) =>
        views.map((view) => (view.id === id ? { ...view, autoRotate } : view)),
      ),
    [],
  );

  const show = useCallback((view: ModelView) => {
    setOpened(true);
    setViews((views) => [...views, view]);

    return () => setViews((views) => views.filter(({ id }) => id !== view.id));
  }, []);

  // 離開的頁面會留著狀態，只清掉 effect；<Canvas> 的 WebGL 這時已經釋放，回來要重開
  // https://nextjs.org/docs/app/guides/preserving-ui-state
  useEffect(() => () => setOpened(false), []);

  const stage = useMemo(
    () => ({ failed, rotate, show }),
    [failed, rotate, show],
  );

  return (
    <ModelStageContext value={stage}>
      {opened && !failed && (
        <ModelCanvas onContextLost={() => setFailed(true)} views={views} />
      )}
      {children}
    </ModelStageContext>
  );
};

export default ModelStage;
