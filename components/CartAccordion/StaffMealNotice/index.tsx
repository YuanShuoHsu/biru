"use client";

import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { useSnackbar } from "notistack";
import useSWRMutation from "swr/mutation";

import { LocalCafe } from "@mui/icons-material";
import { Alert, Button, Chip, Stack } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { components } from "@/types/api";
import type { OrderQuoteResponse } from "@/types/orders";
import type { RouteParams } from "@/types/routeParams";

import { getErrorMessage } from "@/utils/errors";
import { sendRequest } from "@/utils/fetcher";

const StyledStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(1),
  justifyContent: "flex-end",
  padding: theme.spacing(1, 2),
}));

const StyledAlert = styled(Alert)(({ theme }) => ({
  margin: theme.spacing(1, 2),
}));

interface StaffMealNoticeProps {
  amount: string;
  blockedBy: OrderQuoteResponse["staffMealBlockedBy"];
  isApplied: boolean;
  onSignatureChange: () => Promise<unknown>;
}

const StaffMealNotice = ({
  amount,
  blockedBy,
  isApplied,
  onSignatureChange,
}: StaffMealNoticeProps) => {
  const { organizationSlug } = useParams<RouteParams<"organizationSlug">>();

  const { enqueueSnackbar } = useSnackbar();

  const tOrder = useTranslations("order");

  const { isMutating, trigger } = useSWRMutation(
    `/api/organizations/${organizationSlug}/attendance/me/meal-signature`,
    sendRequest<
      components["schemas"]["StaffBenefitsResponseDto"],
      components["schemas"]["SetMealSignatureDto"]
    >({ method: "PUT" }),
    { onError: () => {} },
  );

  const handleSignatureChange = async (agreed: boolean) => {
    try {
      await trigger({ agreed });
      await onSignatureChange();
      enqueueSnackbar(
        tOrder(`cart.staffMeal.${agreed ? "agreed" : "withdrawn"}`),
        { variant: "success" },
      );
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    }
  };

  if (blockedBy)
    return (
      <StyledAlert
        action={
          blockedBy === "mealSignatureRequired" && (
            <Button
              color="inherit"
              loading={isMutating}
              onClick={() => handleSignatureChange(true)}
              size="small"
            >
              {tOrder("cart.staffMeal.agree")}
            </Button>
          )
        }
        severity="info"
      >
        {tOrder(`cart.staffMeal.${blockedBy}`)}
      </StyledAlert>
    );

  if (!isApplied) return null;

  return (
    <StyledStack direction="row">
      <Chip
        color="primary"
        icon={<LocalCafe />}
        label={tOrder("cart.staffMeal.applied", { amount })}
        size="small"
        variant="outlined"
      />
      <Button
        loading={isMutating}
        onClick={() => handleSignatureChange(false)}
        size="small"
      >
        {tOrder("cart.staffMeal.withdraw")}
      </Button>
    </StyledStack>
  );
};

export default StaffMealNotice;
