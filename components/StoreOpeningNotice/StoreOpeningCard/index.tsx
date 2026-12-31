"use client";

import { useTranslations } from "next-intl";

import LocationDetails, {
  hasLocationDetails,
} from "@/components/LocationDetails";
import StoreOpeningSignUpButton from "@/components/StoreOpeningSignUpButton";

import { ORDER_MODE } from "@/constants/orderMode";

import { useIsGuest } from "@/hooks/useIsGuest";
import { useStoreOpeningLabel } from "@/hooks/useStoreOpeningLabel";

import { Celebration, Storefront } from "@mui/icons-material";
import {
  Button,
  Card,
  CardContent,
  Divider,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useTablet } from "@/providers/tablet-provider";

import type { OrganizationResponse } from "@/types/organizations";

import { SITE_NAME } from "@/utils/metadata";

const StyledCardContent = styled(CardContent)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: theme.spacing(2),
  textAlign: "center",
}));

const DetailsStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
  textAlign: "start",
}));

interface StoreOpeningCardProps {
  orderableSlugs: OrganizationResponse["slug"][];
  organization?: OrganizationResponse;
  showReservation?: boolean;
}

const StoreOpeningCard = ({
  orderableSlugs,
  organization,
  showReservation,
}: StoreOpeningCardProps) => {
  const getOpeningLabel = useStoreOpeningLabel();
  const isGuest = useIsGuest();
  const isTablet = !!useTablet();

  const tStoreOpening = useTranslations("storeOpening");

  const pickupPath = `/order/${ORDER_MODE.Pickup}`;

  return (
    <Card variant="outlined">
      <StyledCardContent>
        <Celebration color="primary" fontSize="large" />
        <Typography component="h1" variant="h6">
          {organization?.name ?? SITE_NAME}
        </Typography>
        <Typography color="primary" variant="h5">
          {getOpeningLabel(organization ?? { openingDate: null })}
        </Typography>
        {isGuest && (
          <Typography color="textSecondary" variant="body2">
            {tStoreOpening("signUpHint")}
          </Typography>
        )}
        <StoreOpeningSignUpButton />
        {orderableSlugs.length > 0 && !isTablet && (
          <Button
            href={
              orderableSlugs.length === 1
                ? `${pickupPath}/${orderableSlugs[0]}`
                : pickupPath
            }
            size="small"
            startIcon={<Storefront />}
            variant="outlined"
          >
            {tStoreOpening("otherStores")}
          </Button>
        )}
        {organization && hasLocationDetails(organization) && (
          <>
            <Divider flexItem />
            <DetailsStack>
              <LocationDetails
                organization={organization}
                showMap={false}
                showReservation={showReservation}
              />
            </DetailsStack>
          </>
        )}
      </StyledCardContent>
    </Card>
  );
};

export default StoreOpeningCard;
