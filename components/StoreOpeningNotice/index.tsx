"use client";

import { useTranslations } from "next-intl";

import LocationDetails from "@/components/LocationDetails";
import StoreOpeningSignUpButton from "@/components/StoreOpeningSignUpButton";

import { useStoreOpeningLabel } from "@/hooks/useStoreOpeningLabel";

import { Celebration } from "@mui/icons-material";
import { Card, CardContent, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { OrganizationResponse } from "@/types/organizations";

import { SITE_NAME } from "@/utils/metadata";

const StyledCardContent = styled(CardContent)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: theme.spacing(2),
  textAlign: "center",
}));

interface StoreOpeningNoticeProps {
  organization?: OrganizationResponse;
}

const StoreOpeningNotice = ({ organization }: StoreOpeningNoticeProps) => {
  const getOpeningLabel = useStoreOpeningLabel();

  const tStoreOpening = useTranslations("storeOpening");

  return (
    <>
      <Card variant="outlined">
        <StyledCardContent>
          <Celebration color="primary" fontSize="large" />
          <Typography component="h1" variant="h6">
            {organization?.name ?? SITE_NAME}
          </Typography>
          <Typography color="primary" variant="h5">
            {getOpeningLabel(organization ?? { openingDate: null })}
          </Typography>
          <Typography color="textSecondary" variant="body2">
            {tStoreOpening("description")}
          </Typography>
          <StoreOpeningSignUpButton />
        </StyledCardContent>
      </Card>
      {organization && (
        <LocationDetails organization={organization} showMap={false} />
      )}
    </>
  );
};

export default StoreOpeningNotice;
