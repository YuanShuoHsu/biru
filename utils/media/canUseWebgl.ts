let supported: boolean | undefined;

// https://threejs.org/manual/#en/webgl-compatibility-check
// 只在瀏覽器裡用；有 3D 模型要顯示時才檢查
export const canUseWebgl = () => {
  if (supported === undefined) {
    const context = document.createElement("canvas").getContext("webgl2");
    supported = !!context;
    // 瀏覽器同時能開的 WebGL 有上限，檢查完就還回去
    context?.getExtension("WEBGL_lose_context")?.loseContext();
  }

  return supported;
};
