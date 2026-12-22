import { useSWRConfig } from "swr";

import { deviceSessionsKey } from "@/hooks/useDeviceSessions";

import { authClient } from "@/lib/auth-client";

import { useAuthStore } from "@/providers/auth-store-provider";

import { isSessionsKey } from "../Sessions";

const useRefreshSession = () => {
  const { setSession } = useAuthStore((state) => state);

  const { mutate } = useSWRConfig();

  return async () => {
    const result = await authClient.getSession().catch(() => null);
    if (result && !result.error) setSession(result.data);

    await Promise.all([mutate(isSessionsKey), mutate(deviceSessionsKey)]);
  };
};

export default useRefreshSession;
