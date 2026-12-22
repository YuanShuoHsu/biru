"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";

import { Link, usePathname } from "@/i18n/navigation";

import { Alert, Button } from "@mui/material";

import { useJoinedSharedCart } from "@/providers/shared-cart-provider";

import { getHref } from "@/utils/href";

const SharedCartRequestsAlert = () => {
  const joinedSharedCart = useJoinedSharedCart();

  const pathname = usePathname();
  const searchParams = useSearchParams();

  const tOrder = useTranslations("order");

  if (!joinedSharedCart?.requests.length) return null;

  return (
    <Alert
      action={
        <Button
          color="inherit"
          component={Link}
          href={getHref(`${pathname}/cart`, Object.fromEntries(searchParams))}
          size="small"
        >
          {tOrder("cart.view")}
        </Button>
      }
      severity="info"
    >
      {tOrder("sharedCart.requests.pending", {
        count: joinedSharedCart.requests.length,
      })}
    </Alert>
  );
};

export default SharedCartRequestsAlert;
