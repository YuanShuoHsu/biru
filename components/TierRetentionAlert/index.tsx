"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import useSWR from "swr";

import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useSession } from "@/hooks/useSession";

import { Alert, type AlertProps, AlertTitle, Button } from "@mui/material";

import { useTablet } from "@/providers/tablet-provider";

import type { MyMemberTier } from "@/types/points";

import { fetcher } from "@/utils/fetcher";

const TierRetentionAlert = (props: AlertProps) => {
  const locale = useLocale();

  const session = useSession();
  const tablet = useTablet();

  const { data: memberTier } = useSWR(
    session && !tablet
      ? [`/api/users/me/member-tier?lang=${locale}`, session.user.id]
      : null,
    ([url]: [string, string]) => fetcher<MyMemberTier>(url),
    { onError: () => {}, shouldRetryOnError: false },
  );

  const format = useFormatter();
  const formatMoney = useFormatMoney();

  const tAuth = useTranslations("auth");

  if (!memberTier?.amountToRetain || !memberTier.expiresAt) return null;

  return (
    <Alert
      action={
        <Button color="inherit" href="/auth/member-tier" size="small">
          {tAuth("memberTier.reminder.action")}
        </Button>
      }
      severity="info"
      {...props}
    >
      <AlertTitle>
        {tAuth("memberTier.reminder.title", { tier: memberTier.name })}
      </AlertTitle>
      {tAuth("memberTier.reminder.description", {
        amount: formatMoney(memberTier.amountToRetain, memberTier.currency),
        date: format.dateTime(new Date(memberTier.expiresAt), "date"),
      })}
    </Alert>
  );
};

export default TierRetentionAlert;
