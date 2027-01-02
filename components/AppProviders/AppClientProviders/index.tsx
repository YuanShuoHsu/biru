// https://mui.com/material-ui/integrations/nextjs/

"use client";

import { SnackbarProvider } from "notistack";
import { Suspense } from "react";
import { SWRConfiguration } from "swr";

import LocaleProvider from "@/components/LocaleProvider";
import OAuthSnackbar from "@/components/OAuthSnackbar";
import SnackbarCloseButton from "@/components/SnackbarCloseButton";

import { useRestoreViewport } from "@/hooks/useRestoreViewport";

import { AppRouterCacheProvider } from "@mui/material-nextjs/v15-appRouter";

import { AuthStoreProvider } from "@/providers/auth-store-provider";
import { CartStoreProvider } from "@/providers/cart-store-provider";
import { CountdownStoreProvider } from "@/providers/countdown-store-provider";
import { DialogStoreProvider } from "@/providers/dialog-store-provider";
import { DrawerStoreProvider } from "@/providers/drawer-store-provider";
import { OrderSearchStoreProvider } from "@/providers/order-search-store-provider";
import SWRProvider from "@/providers/SWRProvider";
import { UploadAvatarStoreProvider } from "@/providers/upload-avatar-store-provider";
import { ViewStoreProvider } from "@/providers/view-store-provider";

import type { Session } from "@/types/auth";

interface AppClientProvidersProps {
  children: React.ReactNode;
  fallback: SWRConfiguration["fallback"];
  sessionPromise: Promise<Session | null>;
}

const AppClientProviders = ({
  children,
  fallback,
  sessionPromise,
}: AppClientProvidersProps) => {
  useRestoreViewport();

  return (
    <AppRouterCacheProvider options={{ enableCssLayer: true }}>
      <LocaleProvider>
        <SnackbarProvider
          action={(snackbarId) => (
            <SnackbarCloseButton snackbarId={snackbarId} />
          )}
          anchorOrigin={{ vertical: "top", horizontal: "right" }}
          classes={{
            containerAnchorOriginTopRight:
              "notistack-container-top-right-offset",
          }}
          maxSnack={3}
        >
          <Suspense>
            <OAuthSnackbar />
          </Suspense>
          <AuthStoreProvider sessionPromise={sessionPromise}>
            <SWRProvider fallback={fallback}>
              <CartStoreProvider>
                <CountdownStoreProvider>
                  <DialogStoreProvider>
                    <DrawerStoreProvider>
                      <OrderSearchStoreProvider>
                        <UploadAvatarStoreProvider>
                          <ViewStoreProvider>{children}</ViewStoreProvider>
                        </UploadAvatarStoreProvider>
                      </OrderSearchStoreProvider>
                    </DrawerStoreProvider>
                  </DialogStoreProvider>
                </CountdownStoreProvider>
              </CartStoreProvider>
            </SWRProvider>
          </AuthStoreProvider>
        </SnackbarProvider>
      </LocaleProvider>
    </AppRouterCacheProvider>
  );
};

export default AppClientProviders;
