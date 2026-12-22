"use client";

import { useTranslations } from "next-intl";

import TabletPairing from "./TabletPairing";

import ErrorAlert from "@/components/ErrorAlert";
import { StyledCardContent } from "@/components/FormCard";

import { useCurrentTablet } from "@/hooks/useCurrentTablet";

import { Card, Chip, CircularProgress, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

const CenterCardContent = styled(StyledCardContent)({
  alignItems: "center",
  textAlign: "center",
});

const StyledCircularProgress = styled(CircularProgress)({
  alignSelf: "center",
});

const Tablet = () => {
  const { confirmTablet, error, mutate, tablet } = useCurrentTablet();

  const tCommon = useTranslations("common");
  const tTablet = useTranslations("tablet");

  if (tablet === undefined)
    return error ? (
      <ErrorAlert onRetry={() => mutate()} />
    ) : (
      <StyledCircularProgress aria-label={tCommon("loading")} />
    );

  if (!tablet) return <TabletPairing confirmTablet={confirmTablet} />;

  return (
    <Card variant="outlined">
      <CenterCardContent>
        <Typography component="h1" variant="h4">
          {tablet.organizationName}
        </Typography>
        <Typography variant="h6">{tablet.name}</Typography>
        <Chip
          color="primary"
          label={tTablet(`purpose.${tablet.purpose}`)}
          variant="outlined"
        />
        <Typography color="textSecondary" variant="body1">
          {tTablet("paired")}
        </Typography>
      </CenterCardContent>
    </Card>
  );
};

export default Tablet;
