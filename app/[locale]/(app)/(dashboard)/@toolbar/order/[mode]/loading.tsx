"use client";

import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";

import { StoreStack } from "./[organizationSlug]/styled";

import { StyledTextField } from "@/components/OrderOrganizationTextField";

import { ORDER_MODE } from "@/constants/orderMode";

import { useOrderPath } from "@/hooks/useOrderPath";

import { usePathname } from "@/i18n/navigation";

import { Skeleton } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { RouteParams } from "@/types/routeParams";

const InfoButtonSkeleton = styled(Skeleton)(({ theme }) => ({
  width: theme.spacing(5),
  height: theme.spacing(5),
  flexShrink: 0,
}));

const ToolbarOrderModeLoading = () => {
  const { mode } = useParams<RouteParams<"mode">>();
  const orderPath = useOrderPath();
  const pathname = usePathname();

  const tOrder = useTranslations("order");

  const isPickup = mode === ORDER_MODE.Pickup;

  return (
    <StoreStack direction="row">
      <StyledTextField
        aria-busy
        disabled
        fullWidth
        label={tOrder(
          isPickup ? "organizationSlug.select.label" : "organizationSlug.label",
        )}
        required={isPickup}
        size="small"
        slotProps={{ inputLabel: { shrink: true } }}
        value=""
      />
      {isPickup && pathname === orderPath && (
        <InfoButtonSkeleton variant="rounded" />
      )}
    </StoreStack>
  );
};

export default ToolbarOrderModeLoading;
