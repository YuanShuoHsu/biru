"use client";

import { useParams } from "next/navigation";
import { useSnackbar } from "notistack";
import { useSWRConfig } from "swr";

import { sharedCartKey } from "@/hooks/useSharedCart";

import type { RouteParams } from "@/types/routeParams";
import type {
  SharedCartResponse,
  UpdateSharedCartItemDto,
} from "@/types/sharedCarts";

import { getErrorMessage } from "@/utils/errors";
import { sendRequest } from "@/utils/fetcher";

export const useSharedCartAction = () => {
  const { organizationSlug } = useParams<RouteParams<"organizationSlug">>();

  const { mutate } = useSWRConfig();

  const { enqueueSnackbar } = useSnackbar();

  return async (
    method: "DELETE" | "POST" | "PUT",
    path: string,
    arg?: UpdateSharedCartItemDto,
  ) => {
    const key = sharedCartKey(organizationSlug);

    try {
      const sharedCart = await sendRequest<
        SharedCartResponse,
        UpdateSharedCartItemDto
      >({ method })(`${key}/${path}`, { arg });

      await mutate(key, sharedCart, { revalidate: false });
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      await mutate(key);
    }
  };
};
