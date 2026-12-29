// https://threejs.org/manual/#en/multiple-elements
// drei 的 View 用視窗座標判斷有沒有離開畫面，只適合鋪滿視窗的 <Canvas>，所以自己用 scissor 分區畫

import { Suspense, useEffect, useMemo, useRef, useState } from "react";

import type { ModelView } from ".";

import ErrorBoundary from "@/components/ErrorBoundary";

import { useMediaQuery } from "@mui/material";
import { styled } from "@mui/material/styles";
import {
  Clone,
  OrbitControls,
  PerspectiveCamera,
  useGLTF,
} from "@react-three/drei";
import { Canvas, createPortal, useFrame, useThree } from "@react-three/fiber";
import { PerspectiveCamera as ThreePerspectiveCamera, Scene } from "three";

import { frameModel, lightScene, MODEL_FOV } from "@/utils/media/modelScene";

const StageBox = styled("div")({
  position: "absolute",
  inset: 0,
  pointerEvents: "none",
});

const Model = ({
  autoRotate,
  view: { element, onReady, url },
}: {
  autoRotate: boolean;
  view: ModelView;
}) => {
  const isReady = useRef(false);

  const { scene: model } = useGLTF(url, false, true);
  const { center, distance, position } = useMemo(
    () => frameModel(model),
    [model],
  );

  useFrame(({ camera, gl, scene }) => {
    if (!(camera instanceof ThreePerspectiveCamera)) return;

    const stage = gl.domElement.getBoundingClientRect();
    const { bottom, height, left, width } = element.getBoundingClientRect();
    if (!width || !height) return;

    const area = [
      left - stage.left,
      stage.bottom - bottom,
      width,
      height,
    ] as const;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    gl.setViewport(...area);
    gl.setScissor(...area);
    gl.setScissorTest(true);
    gl.render(scene, camera);

    if (isReady.current) return;

    isReady.current = true;
    onReady();
  }, 2);

  return (
    <>
      <PerspectiveCamera
        far={distance * 10}
        fov={MODEL_FOV}
        makeDefault
        manual
        near={distance / 100}
        position={position}
      />
      <OrbitControls
        autoRotate={autoRotate}
        domElement={element}
        enablePan={false}
        enableZoom={false}
        target={center}
      />
      {/* 同一個模型可能同時出現在好幾格，一個物件只能放進一個場景 */}
      <Clone object={model} />
    </>
  );
};

const LoadFailure = ({ onError }: Pick<ModelView, "onError">) => {
  useEffect(onError, [onError]);

  return null;
};

const ModelScene = ({
  autoRotate,
  environment,
  view,
}: {
  autoRotate: boolean;
  environment: Scene["environment"];
  view: ModelView;
}) => {
  const [scene] = useState(() => {
    const scene = new Scene();
    scene.environment = environment;

    return scene;
  });

  return createPortal(
    <ErrorBoundary fallback={<LoadFailure onError={view.onError} />}>
      <Suspense fallback={null}>
        <Model autoRotate={autoRotate} view={view} />
      </Suspense>
    </ErrorBoundary>,
    scene,
  );
};

const Stage = ({
  autoRotate,
  onContextLost,
  views,
}: {
  autoRotate: boolean;
  onContextLost: () => void;
  views: ModelView[];
}) => {
  const gl = useThree(({ gl }) => gl);
  const [{ environment }] = useState(() => {
    const scene = new Scene();
    lightScene(gl, scene);

    return scene;
  });

  useEffect(() => {
    const canvas = gl.domElement;
    canvas.addEventListener("webglcontextlost", onContextLost);

    return () => canvas.removeEventListener("webglcontextlost", onContextLost);
  }, [gl, onContextLost]);

  useFrame(({ gl }) => {
    gl.setScissorTest(false);
    gl.clear();
  }, 1);

  return views.map((view) => (
    <ModelScene
      autoRotate={autoRotate}
      environment={environment}
      key={view.id}
      view={view}
    />
  ));
};

interface ModelCanvasProps {
  onContextLost: () => void;
  views: ModelView[];
}

const ModelCanvas = ({ onContextLost, views }: ModelCanvasProps) => {
  // https://mui.com/material-ui/react-use-media-query/#client-side-only-rendering
  const prefersReducedMotion = useMediaQuery(
    "(prefers-reduced-motion: reduce)",
    { noSsr: true },
  );

  return (
    <ErrorBoundary fallback={null}>
      <StageBox aria-hidden>
        <Canvas
          frameloop={views.length ? "always" : "never"}
          style={{ visibility: views.length ? "visible" : "hidden" }}
        >
          <Stage
            autoRotate={!prefersReducedMotion}
            onContextLost={onContextLost}
            views={views}
          />
        </Canvas>
      </StageBox>
    </ErrorBoundary>
  );
};

export default ModelCanvas;
