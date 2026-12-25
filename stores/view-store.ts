import { createStore } from "zustand/vanilla";

import { ViewMode } from "@/types/view";

type ViewState = {
  // 品項影片的聲音：開過一次，這次造訪的其他影片也有聲音
  muted: boolean;
  view: ViewMode;
};

type ViewActions = {
  setMuted: (muted: boolean) => void;
  setView: (view: ViewMode) => void;
};

export type ViewStore = ViewState & ViewActions;

export const defaultInitState: ViewState = {
  muted: true,
  view: "module",
};

export const createViewStore = (initState: ViewState = defaultInitState) => {
  return createStore<ViewStore>()((set) => ({
    ...initState,
    setMuted: (muted) => set({ muted }),
    setView: (view) => set({ view }),
  }));
};
