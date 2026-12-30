import { createStore } from "zustand/vanilla";

import type { Allergen } from "@/types/menus";

type OrderSearchState = {
  excludedAllergens: Allergen[];
  orderSearchText: string;
  showUnconfirmedItems: boolean;
};

type OrderSearchActions = {
  clearExcludedAllergens: () => void;
  clearOrderSearchText: () => void;
  setExcludedAllergens: (allergens: Allergen[]) => void;
  setOrderSearchText: (text: string) => void;
  setShowUnconfirmedItems: (show: boolean) => void;
};

export type OrderSearchStore = OrderSearchState & OrderSearchActions;

export const defaultInitState: OrderSearchState = {
  excludedAllergens: [],
  orderSearchText: "",
  showUnconfirmedItems: false,
};

export const createOrderSearchStore = (
  initState: OrderSearchState = defaultInitState,
) => {
  return createStore<OrderSearchStore>()((set) => ({
    ...initState,
    clearExcludedAllergens: () =>
      set({ excludedAllergens: [], showUnconfirmedItems: false }),
    clearOrderSearchText: () => set({ orderSearchText: "" }),
    setExcludedAllergens: (allergens) =>
      set({ excludedAllergens: allergens, showUnconfirmedItems: false }),
    setOrderSearchText: (text) => set({ orderSearchText: text }),
    setShowUnconfirmedItems: (show) => set({ showUnconfirmedItems: show }),
  }));
};
