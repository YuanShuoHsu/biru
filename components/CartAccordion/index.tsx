"use client";

import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import useSWR from "swr";

import StaffMealNotice from "./StaffMealNotice";

import CartComboSuggestion from "@/components/CartComboSuggestion";
import CartItemList from "@/components/CartItemList";
import CustomizedAccordions from "@/components/CustomizedAccordions";

import { Link } from "@/i18n/navigation";

import { Badge, Stars } from "@mui/icons-material";
import {
  type AccordionProps,
  Box,
  Chip,
  Stack,
  Typography,
  type TypographyProps,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { API_ORDER_MODE } from "@/constants/orderMode";

import {
  type OrderCartItem,
  useCartOrderItems,
} from "@/hooks/useCartOrderItems";
import useCartQuote from "@/hooks/useCartQuote";
import { useRoutes } from "@/hooks/useRoutes";
import { useSession } from "@/hooks/useSession";

import type { ValidateCouponResponse } from "@/types/coupons";
import type { ExpectedPointsDto, ExpectedPointsResponse } from "@/types/orders";
import type { RouteParams } from "@/types/routeParams";

import { sendRequest } from "@/utils/fetcher";

const LabelTypography = styled(Typography)<TypographyProps>({
  flex: 1,
});

const ChipBox = styled(Box)(({ theme }) => ({
  display: "flex",
  justifyContent: "flex-end",
  padding: theme.spacing(1, 2),
}));

const StyledStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(1),
}));

const OriginalPriceTypography = styled(Typography)({
  fontWeight: "bold",
  textDecoration: "line-through",
});

const AmountTypography = styled(Typography)<TypographyProps>({
  fontWeight: "bold",
});

const StyledBox = styled(Box)({
  flex: 1,
});

interface CartAccordionProps extends Omit<AccordionProps, "children"> {
  coupon: ValidateCouponResponse | null;
  couponUnresolved?: boolean;
  memberGrantId?: string;
  pickupTime?: string;
  showExpectedPoints?: boolean;
}

const CartAccordion = ({
  coupon,
  couponUnresolved,
  memberGrantId,
  pickupTime,
  showExpectedPoints = false,
  ...props
}: CartAccordionProps) => {
  const {
    formatAmount,
    isQuoted,
    revalidateQuote,
    staffDiscount,
    staffMealBlockedBy,
    staffMealDiscount,
    subtotal,
    total: quotedTotal,
  } = useCartQuote(memberGrantId, pickupTime);
  const total = coupon ? coupon.total : quotedTotal;
  const isDiscounted = !!coupon || total !== subtotal;
  const { orderItems } = useCartOrderItems();

  const { mode, organizationSlug } =
    useParams<RouteParams<"mode" | "organizationSlug">>();

  const session = useSession();
  const navItem = useRoutes();

  const tCommon = useTranslations("common");
  const tOrder = useTranslations("order");

  const { data } = useSWR<ExpectedPointsResponse>(
    showExpectedPoints && orderItems.length
      ? [
          `/api/organizations/${String(organizationSlug)}/orders/expected-points`,
          orderItems,
          API_ORDER_MODE[mode],
          coupon?.code,
        ]
      : null,
    ([url, items, mode, discountCode]: [
      string,
      OrderCartItem[],
      ExpectedPointsDto["mode"],
      string | undefined,
    ]) =>
      sendRequest<ExpectedPointsResponse, ExpectedPointsDto>()(url, {
        arg: { discountCode, items, mode },
      }),
    {
      onError: () => {},
      revalidateOnFocus: false,
      shouldRetryOnError: false,
    },
  );
  const expectedPoints = data?.expectedPoints;

  return (
    <>
      <CustomizedAccordions
        elevation={0}
        summary={
          <>
            <LabelTypography component="span" variant="subtitle1">
              {tCommon(isDiscounted ? "total" : "subtotal")}
            </LabelTypography>
            <StyledStack direction="row">
              {isDiscounted && (
                <OriginalPriceTypography color="textDisabled" variant="caption">
                  {formatAmount(subtotal)}
                </OriginalPriceTypography>
              )}
              <AmountTypography
                color={isQuoted ? "primary" : "textDisabled"}
                component="span"
                variant="h6"
              >
                {formatAmount(total)}
              </AmountTypography>
            </StyledStack>
            <StyledBox />
          </>
        }
        {...props}
      >
        <CartItemList
          compact
          memberGrantId={memberGrantId}
          pickupTime={pickupTime}
        />
      </CustomizedAccordions>
      {/* 換套餐會改變購物車，刷過的會員授權就不能用了 */}
      {!coupon && !couponUnresolved && !memberGrantId && (
        <CartComboSuggestion />
      )}
      {!coupon && !couponUnresolved && (
        <StaffMealNotice
          amount={formatAmount(String(staffMealDiscount))}
          blockedBy={staffMealBlockedBy}
          isApplied={staffMealDiscount > 0}
          onSignatureChange={revalidateQuote}
        />
      )}
      {(Number(staffDiscount) > 0 || (coupon && staffMealDiscount > 0)) && (
        <ChipBox>
          {coupon ? (
            <Typography color="textSecondary" variant="caption">
              {tOrder("cart.staffDiscountReplaced")}
            </Typography>
          ) : (
            <Chip
              color="primary"
              icon={<Badge />}
              label={tOrder("cart.staffDiscount", {
                amount: formatAmount(staffDiscount),
              })}
              size="small"
              variant="outlined"
            />
          )}
        </ChipBox>
      )}
      {showExpectedPoints && !!expectedPoints && !couponUnresolved && (
        <ChipBox>
          {session ? (
            <Chip
              color="primary"
              icon={<Stars />}
              label={tOrder("cart.expectedPoints", { points: expectedPoints })}
              size="small"
              variant="outlined"
            />
          ) : (
            <Chip
              clickable
              color="primary"
              component={Link}
              href={navItem("/auth/sign-in").to ?? "/auth/sign-in"}
              icon={<Stars />}
              label={tOrder("cart.signInForPoints", { points: expectedPoints })}
              size="small"
              variant="outlined"
            />
          )}
        </ChipBox>
      )}
    </>
  );
};

export default CartAccordion;
