import { useAuthStore } from "@/providers/auth-store-provider";
import { useTablet } from "@/providers/tablet-provider";

export const useIsGuest = () => {
  const session = useAuthStore((state) => state.session);
  const isTablet = !!useTablet();

  return !session && !isTablet;
};
