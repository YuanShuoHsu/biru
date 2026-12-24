import { useEffect, useEffectEvent, useState } from "react";
import useSWR from "swr";

import { joinMenuRoom, menuSocket } from "@/app/socket";

import { useSession } from "@/hooks/useSession";
import { useSocketConnection } from "@/hooks/useSocketConnection";

import type {
  MemberBarcodeResponse,
  MemberBarcodeStatusResponse,
} from "@/types/memberBarcodes";

import { type FetchError, fetcher, sendRequest } from "@/utils/fetcher";

const MEMBER_BARCODE_URL = "/api/users/me/member-barcode";
const COUNTDOWN_INTERVAL_MS = 250;

interface MemberBarcode extends MemberBarcodeResponse {
  durationMs: number;
  expiresAtMs: number;
}

// 手機的時鐘可能不準，用伺服器給的有效時間長度換算成這支手機的到期時間
const withDeadline = (barcode: MemberBarcodeResponse): MemberBarcode => {
  const durationMs =
    Date.parse(barcode.expiresAt) - Date.parse(barcode.serverTime);

  return { ...barcode, durationMs, expiresAtMs: Date.now() + durationMs };
};

const issueMemberBarcode = async (url: string) =>
  withDeadline(await fetcher<MemberBarcodeResponse>(url));

export interface MemberBarcodeUsage {
  nonce: string;
  organizationName: string;
}

export const useMemberBarcode = () => {
  const [now, setNow] = useState(0);
  const [usage, setUsage] = useState<MemberBarcodeUsage | null>(null);

  const session = useSession();
  const userId = session?.user.id;

  const {
    data: barcode,
    error,
    isValidating,
    mutate,
  } = useSWR<MemberBarcode, FetchError>(
    MEMBER_BARCODE_URL,
    issueMemberBarcode,
    {
      onError: () => undefined,
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
    },
  );

  const { isConnected } = useSocketConnection(menuSocket);

  const renew = () => mutate();

  const showUsage = (used: MemberBarcodeUsage) => {
    setUsage(used);
    if (used.nonce === barcode?.nonce) void renew();
  };

  // 斷線或在背景時收不到「已使用」，回來時要自己查
  const checkStatus = useEffectEvent(async () => {
    if (!barcode) return;

    const { nonce } = barcode;
    const status = await fetcher<MemberBarcodeStatusResponse>(
      `${MEMBER_BARCODE_URL}/${nonce}`,
    ).catch(() => null);

    if (status?.organizationName)
      showUsage({ nonce, organizationName: status.organizationName });
    else if (barcode.expiresAtMs <= Date.now()) void renew();
  });

  const onUsed = useEffectEvent(showUsage);

  const expiresAtMs = barcode?.expiresAtMs;

  useEffect(() => {
    if (!expiresAtMs) return;

    const interval = setInterval(() => {
      setNow(Date.now());
      if (Date.now() < expiresAtMs) return;

      clearInterval(interval);
      void checkStatus();
    }, COUNTDOWN_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [expiresAtMs]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") void checkStatus();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, []);

  useEffect(() => {
    if (!isConnected || !userId) return;

    const handleUsed = (used: MemberBarcodeUsage) => onUsed(used);
    const handleJoined = () => void checkStatus();

    const stopJoining = joinMenuRoom(
      "joinMemberBarcode",
      { userId },
      { onError: handleJoined, onJoined: handleJoined },
    );
    menuSocket.on("memberBarcodeUsed", handleUsed);

    return () => {
      stopJoining();
      menuSocket.off("memberBarcodeUsed", handleUsed);
      menuSocket.emit("leaveMemberBarcode", { userId });
    };
  }, [isConnected, userId]);

  const reset = async () => {
    const renewed = await sendRequest<MemberBarcodeResponse>()(
      `${MEMBER_BARCODE_URL}/reset`,
    );
    await mutate(withDeadline(renewed), { revalidate: false });
  };

  const remainingMs = barcode
    ? Math.min(Math.max(barcode.expiresAtMs - now, 0), barcode.durationMs)
    : 0;

  return {
    barcode,
    dismissUsage: () => setUsage(null),
    error,
    isRenewing: isValidating,
    isUsable: remainingMs > 0 && usage?.nonce !== barcode?.nonce,
    remainingMs,
    renew,
    reset,
    usage,
  };
};
