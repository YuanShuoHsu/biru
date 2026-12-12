import type { SharedCartAvatar } from "@/types/sharedCarts";

export const SHARED_CART_ANIMAL_EMOJI: Record<
  Exclude<SharedCartAvatar, "member">,
  string
> = {
  cat: "🐱",
  dog: "🐶",
  rabbit: "🐰",
  bear: "🐻",
  fox: "🦊",
  panda: "🐼",
  penguin: "🐧",
  koala: "🐨",
};

export const SHARED_CART_ENTRY_ENABLED = false;

export const SHARED_CART_CODE_PARAM = "sharedCartCode";
