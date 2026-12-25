import { useLocale } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useSnackbar } from "notistack";
import { useEffect, useState } from "react";

import { query } from "@/constants/query";

import { usePathname } from "@/i18n/navigation";

import { authClient } from "@/lib/auth-client";

import type { LinkProvider } from "@/types/linkProviders";

export const useLinkSocial = (provider: LinkProvider) => {
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setLoading(false);
    };

    window.addEventListener("pageshow", handlePageShow);

    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  const locale = useLocale();

  const pathname = usePathname();

  const searchParams = useSearchParams();

  const { enqueueSnackbar } = useSnackbar();

  const link = async () => {
    const url = new URL(
      `/${locale}${pathname}?${searchParams.toString()}`,
      process.env.NEXT_PUBLIC_NEXT_URL,
    );
    const callbackURL = url.toString();
    url.searchParams.set(query.oauth, provider);
    const oauthURL = url.toString();

    try {
      await authClient.linkSocial({
        provider,
        // Google 帶參數回來會顯示登入成功的訊息，連結時不帶
        callbackURL: provider === "line" ? oauthURL : callbackURL,
        errorCallbackURL: oauthURL,
        fetchOptions: {
          onRequest: () => setLoading(true),
          onError: ({ error: { message } }) => {
            setLoading(false);

            enqueueSnackbar(message, { variant: "error" });
          },
        },
      });
    } catch (error) {
      setLoading(false);

      throw error;
    }
  };

  return { link, loading };
};
