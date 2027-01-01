"use client";

import { useTranslations } from "next-intl";
import { Suspense } from "react";

import {
  voucherReminderColors,
  type VoucherReminder,
} from "@/constants/voucherReminders";

import { useUnseenVouchers } from "@/hooks/useUnseenVouchers";

import { usePathname } from "@/i18n/navigation";

import { Badge, badgeClasses } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledBadge = styled(Badge)({
  [`& .${badgeClasses.badge}`]: {
    right: "auto",
    left: "calc(100% - 10px)",
    flexWrap: "nowrap",
    padding: 0,
    transform: "translateY(-50%)",

    [`&.${badgeClasses.invisible}`]: {
      transform: "scale(0) translateY(-50%)",
    },
  },
});

const CountSpan = styled("span", {
  shouldForwardProp: (prop) => prop !== "reminder",
})<{ reminder: VoucherReminder }>(({ reminder, theme }) => ({
  ...voucherReminderColors(theme, reminder),
  boxSizing: "content-box",
  minWidth: 10,
  height: 18,
  padding: theme.spacing(0, 0.5),
  borderRadius: 11,
  border: `2px solid ${theme.vars.palette.background.paper}`,
  lineHeight: "18px",
  textAlign: "center",

  "span + &": {
    zIndex: -1,
    marginLeft: -7,
    paddingLeft: 6,
  },
}));

interface UnseenVouchersBadgeProps {
  children: React.ReactNode;
  className?: string;
}

const UnseenCounts = ({ children, className }: UnseenVouchersBadgeProps) => {
  const pathname = usePathname();

  const { data: { expiringSoonCount = 0, newCount = 0 } = {} } =
    useUnseenVouchers();

  const tAuth = useTranslations("auth");

  const isVisible =
    expiringSoonCount + newCount > 0 && pathname !== "/vouchers";

  return (
    <StyledBadge
      badgeContent={
        isVisible && (
          <>
            {expiringSoonCount > 0 && (
              <CountSpan
                aria-label={tAuth("vouchers.unseenExpiringSoon", {
                  count: expiringSoonCount,
                })}
                reminder="expiringSoon"
                role="img"
              >
                {expiringSoonCount}
              </CountSpan>
            )}
            {newCount > 0 && (
              <CountSpan
                aria-label={tAuth("vouchers.unseenNew", { count: newCount })}
                reminder="new"
                role="img"
              >
                {newCount}
              </CountSpan>
            )}
          </>
        )
      }
      className={className}
    >
      {children}
    </StyledBadge>
  );
};

const UnseenVouchersBadge = ({
  children,
  className,
}: UnseenVouchersBadgeProps) => (
  <Suspense fallback={children}>
    <UnseenCounts className={className}>{children}</UnseenCounts>
  </Suspense>
);

export default UnseenVouchersBadge;
