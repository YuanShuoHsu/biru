"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useSnackbar } from "notistack";
import { useEffect, useState } from "react";

import FormCard, {
  StyledCardActions,
  StyledCardContent,
  StyledCardHeader,
  StyledOutlinedListItem,
} from "@/components/FormCard";
import LineVerificationButton from "@/components/LineVerificationButton";

import { query } from "@/constants/query";

import { useCouponLimits } from "@/hooks/useCouponLimits";
import { useCouponValue } from "@/hooks/useCouponValue";
import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useSession } from "@/hooks/useSession";

import { useRouter } from "@/i18n/navigation";

import { Alert, Button, List, ListItemText, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { PublicPartnerCode } from "@/types/partners";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { getHref } from "@/utils/href";
import { partnerOfferHref } from "@/utils/partners";

const TitleTypography = styled(Typography)({
  fontWeight: "bold",
});

interface PartnerOfferProps {
  offer: PublicPartnerCode;
}

const PartnerOffer = ({ offer }: PartnerOfferProps) => {
  const {
    applicableOrganizationNames,
    code,
    discountCurrency,
    holdsNewCustomerOffer,
    minSubtotal,
    refusal,
    validFrom,
    validThrough,
    verificationRequired,
  } = offer;

  const [isClaiming, setIsClaiming] = useState(false);

  const format = useFormatter();

  const couponLimits = useCouponLimits();
  const couponValue = useCouponValue();

  const formatMoney = useFormatMoney();

  const session = useSession();

  const router = useRouter();

  const { enqueueSnackbar } = useSnackbar();

  const tAuth = useTranslations("auth");
  const tCommon = useTranslations("common");

  const apiUrl = `/api/partner-codes/${encodeURIComponent(code)}`;

  useEffect(() => {
    const countedKey = `partnerCodeClicked:${code}`;
    try {
      if (sessionStorage.getItem(countedKey) !== null) return;
      sessionStorage.setItem(countedKey, "true");
    } catch {}

    fetcher(`${apiUrl}/clicks`, { method: "POST" }).catch(() => {});
  }, [apiUrl, code]);

  const authQuery = { [query.redirectTo]: partnerOfferHref(code) };

  const handleClaim = async () => {
    setIsClaiming(true);

    try {
      await fetcher(`${apiUrl}/claim`, { method: "POST" });

      enqueueSnackbar(tAuth("coupons.claim.success", { code }), {
        variant: "success",
      });

      router.replace("/auth/coupons");
    } catch (error) {
      setIsClaiming(false);

      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      router.refresh();
    }
  };

  return (
    <FormCard>
      <StyledCardHeader
        subheader={
          !session && !refusal && tAuth("coupons.partnerOffer.description")
        }
        title={
          <TitleTypography color="primary" variant="h6">
            {tAuth("coupons.partnerOffer.title")}
          </TitleTypography>
        }
      />
      <StyledCardContent>
        <List disablePadding>
          <StyledOutlinedListItem
            secondaryAction={
              <Typography color="primary" variant="h6">
                {couponValue(offer)}
              </Typography>
            }
          >
            <ListItemText
              primary={code}
              secondary={[
                applicableOrganizationNames?.length &&
                  tAuth("coupons.limitedToStores", {
                    stores: format.list(
                      applicableOrganizationNames,
                      "enumeration",
                    ),
                  }),
                ...couponLimits(offer),
                Number(minSubtotal) > 0 &&
                  tAuth("coupons.minSubtotal", {
                    amount: formatMoney(Number(minSubtotal), discountCurrency),
                  }),
                validFrom &&
                  new Date(validFrom) > new Date() &&
                  tAuth("coupons.validFrom", {
                    date: format.dateTime(new Date(validFrom), "dateTime"),
                  }),
                validThrough &&
                  tAuth("coupons.validUntil", {
                    date: format.dateTime(new Date(validThrough), "dateTime"),
                  }),
              ]
                .filter(Boolean)
                .join(tCommon("middleDot"))}
            />
          </StyledOutlinedListItem>
        </List>
        {refusal && (
          <Alert severity="info">
            {tAuth(`coupons.partnerOffer.refusal.${refusal}`)}
          </Alert>
        )}
        {!refusal && holdsNewCustomerOffer && (
          <Alert severity="info">{tAuth("coupons.oneNewCustomerOffer")}</Alert>
        )}
      </StyledCardContent>
      {refusal ? (
        session && (
          <StyledCardActions disableSpacing>
            <Button fullWidth href="/auth/coupons" variant="outlined">
              {tAuth("coupons.partnerOffer.viewMine")}
            </Button>
          </StyledCardActions>
        )
      ) : (
        <StyledCardActions disableSpacing>
          {!session ? (
            <>
              <Button
                fullWidth
                href={getHref("/auth/sign-up", authQuery)}
                variant="contained"
              >
                {tAuth("referral.invitation.signUp")}
              </Button>
              <Button
                fullWidth
                href={getHref("/auth/sign-in", authQuery)}
                variant="outlined"
              >
                {tAuth("referral.invitation.signIn")}
              </Button>
            </>
          ) : verificationRequired ? (
            <LineVerificationButton fullWidth size="medium" variant="contained">
              {tAuth("lineVerification.claim")}
            </LineVerificationButton>
          ) : (
            <Button
              fullWidth
              loading={isClaiming}
              onClick={handleClaim}
              variant="contained"
            >
              {tAuth("coupons.claim.label")}
            </Button>
          )}
        </StyledCardActions>
      )}
    </FormCard>
  );
};

export default PartnerOffer;
