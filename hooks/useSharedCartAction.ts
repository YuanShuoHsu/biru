"use client";

import { useParams } from "next/navigation";
import { useSnackbar } from "notistack";
import { useSWRConfig } from "swr";

import { sharedCartKey } from "@/hooks/useSharedCart";

import type { RouteParams } from "@/types/routeParams";
import type {
  AddSharedCartItemsDto,
  SharedCartResponse,
  UpdateSharedCartItemDto,
} from "@/types/sharedCarts";

import { getErrorMessage } from "@/utils/errors";
import { sendRequest } from "@/utils/fetcher";

type SharedCartActionArgs = [
  method: "DELETE" | "POST" | "PUT",
  path: string,
  arg?: AddSharedCartItemsDto | UpdateSharedCartItemDto,
];

export const useSharedCartAction = () => {
  const { organizationSlug } = useParams<RouteParams<"organizationSlug">>();

  const { mutate } = useSWRConfig();

  const { enqueueSnackbar } = useSnackbar();

  const requestAction = async <
    T extends SharedCartResponse | null = SharedCartResponse | null,
  >(
    ...[method, path, arg]: SharedCartActionArgs
  ) => {
    const key = sharedCartKey(organizationSlug);

    try {
      const sharedCart = await sendRequest<
        T,
        AddSharedCartItemsDto | UpdateSharedCartItemDto
      >({ method })(`${key}/${path}`, { arg });

      await (sharedCart
        ? mutate(key, sharedCart, { revalidate: false })
        : mutate(key));

      return sharedCart;
    } catch (error) {
      void mutate(key);

      throw error;
    }
  };

  const sendAction = async (...args: SharedCartActionArgs) => {
    await requestAction(...args);
  };

  const runAction = (...args: SharedCartActionArgs) =>
    sendAction(...args).catch((error: unknown) => {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    });

  return { requestAction, runAction, sendAction };
};
