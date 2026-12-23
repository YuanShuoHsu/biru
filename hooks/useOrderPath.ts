import { useParams } from "next/navigation";

import { TABLET_PATH } from "@/constants/tablet";

import { useTablet } from "@/providers/tablet-provider";

import type { RouteParams } from "@/types/routeParams";

export const useOrderPath = () => {
  const { mode, organizationSlug } =
    useParams<RouteParams<"mode" | "organizationSlug">>();

  return `${useTablet() ? TABLET_PATH : ""}/order/${mode}/${organizationSlug}`;
};
