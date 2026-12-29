"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { io } from "next/cache";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { use } from "react";

import OrderPrepEstimateChip from "@/components/OrderPrepEstimateChip";

import { STORE_TIMEZONE } from "@/constants/timezone";

import { Alert, AlertTitle } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useTablet } from "@/providers/tablet-provider";

import type { OrganizationResponse } from "@/types/organizations";
import type { PrepEstimate } from "@/types/orders";

import { getNextOpening, isOpenAt } from "@/utils/openingHours";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const StyledAlert = styled(Alert)({
  flexBasis: "100%",
});

interface OrderStoreStatusProps {
  initialEstimate: PrepEstimate | null;
  isPickup?: boolean;
  organization: OrganizationResponse;
}

const OrderStoreStatus = ({
  initialEstimate,
  isPickup = false,
  organization,
}: OrderStoreStatusProps) => {
  // https://nextjs.org/docs/app/api-reference/functions/io#usage
  use(io());
  const now = dayjs(useNow({ updateInterval: 60_000 })).tz(STORE_TIMEZONE);

  const tablet = useTablet();

  const format = useFormatter();
  const tOrder = useTranslations("order");

  const { pickupMaxAdvanceDays, slug, specialHours } = organization;
  const openingHours = organization.openingHours ?? "";

  if (tablet || isOpenAt(openingHours, now, specialHours))
    return (
      <OrderPrepEstimateChip
        initialEstimate={initialEstimate}
        organizationSlug={slug}
      />
    );

  const nextOpening = getNextOpening(
    openingHours,
    now,
    specialHours,
    pickupMaxAdvanceDays,
  );

  return (
    <StyledAlert severity="warning">
      <AlertTitle>{tOrder("storeStatus.closed")}</AlertTitle>
      {nextOpening &&
        tOrder("storeStatus.nextOpening", {
          time: format.dateTime(nextOpening.toDate(), {
            day: "numeric",
            hour: "2-digit",
            hourCycle: "h23",
            minute: "2-digit",
            month: "numeric",
            timeZone: STORE_TIMEZONE,
            weekday: "short",
          }),
        })}{" "}
      {tOrder(isPickup ? "storeStatus.pickup" : "storeStatus.inStore")}
    </StyledAlert>
  );
};

export default OrderStoreStatus;
