import { useSWRConfig } from "swr";

import { deviceSessionsKey } from "@/hooks/useDeviceSessions";

import { authClient } from "@/lib/auth-client";

import { useAuthStore } from "@/providers/auth-store-provider";

import { isSessionsKey } from "../Sessions";

const useRefreshSession = () => {
  const { setSession } = useAuthStore((state) => state);

  const { mutate } = useSWRConfig();

  return async () => {
    const { data } = await authClient.getSession();
    setSession(data);

    await Promise.all([mutate(isSessionsKey), mutate(deviceSessionsKey)]);
  };
};

export default useRefreshSession;
