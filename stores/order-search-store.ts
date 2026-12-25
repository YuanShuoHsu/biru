import { createStore } from "zustand/vanilla";

import type { Allergen } from "@/types/menus";

type OrderSearchState = {
  excludedAllergens: Allergen[];
  orderSearchText: string;
};

type OrderSearchActions = {
  clearExcludedAllergens: () => void;
  clearOrderSearchText: () => void;
  setExcludedAllergens: (allergens: Allergen[]) => void;
  setOrderSearchText: (text: string) => void;
};

export type OrderSearchStore = OrderSearchState & OrderSearchActions;

export const defaultInitState: OrderSearchState = {
  excludedAllergens: [],
  orderSearchText: "",
};

export const createOrderSearchStore = (
  initState: OrderSearchState = defaultInitState,
) => {
  return createStore<OrderSearchStore>()((set) => ({
    ...initState,
    clearExcludedAllergens: () => set({ excludedAllergens: [] }),
    clearOrderSearchText: () => set({ orderSearchText: "" }),
    setExcludedAllergens: (allergens) => set({ excludedAllergens: allergens }),
    setOrderSearchText: (text) => set({ orderSearchText: text }),
  }));
};
