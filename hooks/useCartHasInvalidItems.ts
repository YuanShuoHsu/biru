"use client";

import useInvalidCartItems from "@/hooks/useInvalidCartItems";

const useCartHasInvalidItems = (): boolean => useInvalidCartItems().length > 0;

export default useCartHasInvalidItems;
