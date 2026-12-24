import { NextIntlClientProvider } from "next-intl";

import AppClientProviders from "./AppClientProviders";

import type { Session } from "@/types/auth";

import { settle } from "@/utils/fetcher";
import { getSession } from "@/utils/session";

// 維護時 API 可能也停機，當成沒登入，維護頁才不會整頁變成錯誤頁
const getMaintenanceSession = async (): Promise<Session | null> => {
  const { data } = await settle(getSession());

  return data ?? null;
};

interface AppProvidersProps {
  children: React.ReactNode;
}

const AppProviders = ({ children }: AppProvidersProps) => {
  const fallback = {};
  const sessionPromise =
    process.env.NEXT_PUBLIC_MAINTENANCE === "true"
      ? getMaintenanceSession()
      : getSession();

  return (
    <NextIntlClientProvider>
      <AppClientProviders fallback={fallback} sessionPromise={sessionPromise}>
        {children}
      </AppClientProviders>
    </NextIntlClientProvider>
  );
};

export default AppProviders;
