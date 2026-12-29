"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";

import { PARTY_SIZE_MAX } from "@/constants/partySize";

import { usePathname } from "@/i18n/navigation";

import { Button, Card, CardContent, Grid, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledCardContent = styled(CardContent)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(2),
  textAlign: "center",
}));

const NumberButton = styled(Button)(({ theme }) => ({
  fontSize: theme.typography.h6.fontSize,
  paddingBlock: theme.spacing(1.5),
}));

const PARTY_SIZES = Array.from(
  { length: PARTY_SIZE_MAX },
  (_, index) => index + 1,
);

const OrderPartySizePrompt = () => {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const tOrder = useTranslations("order");

  return (
    <Card variant="outlined">
      <StyledCardContent>
        <Typography component="h1" variant="h6">
          {tOrder("mode.dineIn.partySize.prompt.title")}
        </Typography>
        <Typography color="textSecondary" variant="body2">
          {tOrder("mode.dineIn.partySize.prompt.description")}
        </Typography>
        <Grid container spacing={1}>
          {PARTY_SIZES.map((count) => (
            <Grid key={count} size={12 / 5}>
              <NumberButton
                aria-label={tOrder("mode.dineIn.partySize.select.value", {
                  count,
                })}
                fullWidth
                href={`${pathname}?${new URLSearchParams({
                  ...Object.fromEntries(searchParams),
                  partySize: String(count),
                })}`}
                variant="outlined"
              >
                {count}
              </NumberButton>
            </Grid>
          ))}
        </Grid>
      </StyledCardContent>
    </Card>
  );
};

export default OrderPartySizePrompt;
