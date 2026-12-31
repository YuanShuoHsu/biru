import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";

import AppClientProviders from "./AppClientProviders";

import type { Session } from "@/types/auth";

import { settle } from "@/utils/fetcher";
import { getSession } from "@/utils/session";

// 維護時 API 可能也停機，當成沒登入，維護頁才不會整頁變成錯誤頁
const getMaintenanceSession = async (): Promise<Session | null> => {
  const { data } = await settle(getSession());

  return data ?? null;
};

// 條款全文只在伺服器端讀取，送進 provider 會讓每一頁都多帶一份
const getClientMessages = async () => {
  const messages = await getMessages();

  return { ...messages, privacy: undefined, terms: undefined };
};

interface AppProvidersProps {
  children: React.ReactNode;
}

const AppProviders = async ({ children }: AppProvidersProps) => {
  const fallback = {};
  const sessionPromise =
    process.env.NEXT_PUBLIC_MAINTENANCE === "true"
      ? getMaintenanceSession()
      : getSession();

  return (
    <NextIntlClientProvider messages={await getClientMessages()}>
      <AppClientProviders fallback={fallback} sessionPromise={sessionPromise}>
        {children}
      </AppClientProviders>
    </NextIntlClientProvider>
  );
};

export default AppProviders;
