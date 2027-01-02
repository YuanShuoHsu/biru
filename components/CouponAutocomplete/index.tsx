"use client";

// https://mui.com/material-ui/react-autocomplete/#AutocompleteHint.tsx
// https://mui.com/material-ui/react-autocomplete/#CountrySelect.tsx
// https://mui.com/material-ui/react-autocomplete/#Filter.tsx
// https://mui.com/material-ui/react-autocomplete/#GloballyCustomizedOptions.tsx
// https://mui.com/material-ui/react-autocomplete/#Highlights.tsx
// https://mui.com/material-ui/react-autocomplete/#RenderGroup.tsx

import match from "autosuggest-highlight/match";
import parse from "autosuggest-highlight/parse";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import React, { useRef, useState } from "react";
import useSWR from "swr";

import ErrorAlert from "@/components/ErrorAlert";
import LineVerificationButton from "@/components/LineVerificationButton";

import { useCouponLimits } from "@/hooks/useCouponLimits";
import { useCouponValue } from "@/hooks/useCouponValue";
import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useTabletMemberBenefits } from "@/hooks/useTabletMemberBenefits";

import { CheckCircle, LocalOffer } from "@mui/icons-material";
import {
  Autocomplete,
  Box,
  CircularProgress,
  createFilterOptions,
  ListItem,
  ListItemIcon,
  ListItemText,
  Stack,
  TextField,
  type TextFieldProps,
  Typography,
  type TypographyProps,
} from "@mui/material";
import { darken, lighten, styled } from "@mui/material/styles";

import { useMenuStore } from "@/providers/menu-store-provider";
import { useTablet } from "@/providers/tablet-provider";

import type { AvailableCoupon } from "@/types/coupons";

import { couponValidUntil } from "@/utils/couponValidity";

const StyledAutocomplete = styled(Autocomplete)({
  "& .MuiAutocomplete-clearIndicator": {
    visibility: "visible",
  },
}) as typeof Autocomplete;

const GroupHeader = styled("div")(({ theme }) => ({
  position: "sticky",
  top: theme.spacing(-1),
  padding: theme.spacing(0.5, 1.25),
  color: theme.vars.palette.primary.main,
  backgroundColor: lighten(theme.palette.primary.light, 0.85),
  zIndex: 1,

  ...theme.applyStyles("dark", {
    backgroundColor: darken(theme.palette.primary.main, 0.8),
  }),
}));

const GroupItems = styled("ul")({
  padding: 0,
});

const InputBox = styled(Box)({
  position: "relative",
});

const HintTypography = styled(Typography)(({ theme }) => ({
  position: "absolute",
  top: theme.spacing(2),
  left: theme.spacing(1.75),
  width: "calc(100% - 75px)",
  opacity: 0.5,
  overflow: "hidden",
  whiteSpace: "nowrap",
  pointerEvents: "none",
  zIndex: 1,
}));

const StyledStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(1),
}));

const HighlightTypography = styled(Typography, {
  shouldForwardProp: (prop) => prop !== "highlight",
})<TypographyProps<"span"> & { highlight: boolean }>(
  ({ highlight, theme }) => ({
    fontWeight: highlight
      ? theme.typography.fontWeightBold
      : theme.typography.fontWeightRegular,
  }),
);

const getOptionKey = (option: AvailableCoupon | string): string =>
  typeof option === "string" ? option : option.userCouponId || option.id;

const getOptionLabel = (option: AvailableCoupon | string): string =>
  typeof option === "string" ? option : option.code;

const filter = createFilterOptions<AvailableCoupon>({
  stringify: getOptionLabel,
});

const MAX_LIMIT_NAMES = 3;

interface CouponAutocompleteProps
  extends Omit<TextFieldProps, "onBlur" | "onChange"> {
  discount?: string;
  loading: boolean;
  memberGrantId?: string;
  onBlur?: React.FocusEventHandler;
  onChange?: (event: { target: { name: string; value: string } }) => void;
}

const CouponAutocomplete = ({
  disabled,
  discount,
  loading,
  memberGrantId,
  name,
  onBlur,
  onChange,
  value: valueCode,
  ...textFieldProps
}: CouponAutocompleteProps) => {
  const couponCode = String(valueCode || "");

  const [code, setCode] = useState("");

  const hint = useRef("");

  const inputValue = couponCode || code;

  const { menu } = useMenuStore((state) => state);

  const format = useFormatter();

  const couponLimits = useCouponLimits();
  const couponValue = useCouponValue();

  const formatMoney = useFormatMoney();

  const locale = useLocale();

  const { organizationSlug } = useParams();

  const tablet = useTablet();

  const tAuth = useTranslations("auth");
  const tCommon = useTranslations("common");
  const tOrder = useTranslations("order");

  const {
    data: sessionCoupons,
    error,
    mutate,
  } = useSWR<AvailableCoupon[]>(
    memberGrantId
      ? null
      : `/api/organizations/${String(organizationSlug)}/coupons/available?lang=${locale}`,
  );
  const { data: memberBenefits } = useTabletMemberBenefits(memberGrantId);
  const availableCoupons =
    (memberGrantId ? memberBenefits?.coupons : sessionCoupons) ?? [];

  const value =
    availableCoupons.find(
      (available) =>
        available.code.toLowerCase() === couponCode.trim().toLowerCase(),
    ) || null;

  return (
    <>
      <StyledAutocomplete
        autoSelect
        disablePortal
        disabled={disabled}
        filterOptions={(options, params) => {
          if (params.inputValue === couponCode) return options;

          return filter(options, params);
        }}
        freeSolo
        fullWidth
        getOptionKey={getOptionKey}
        getOptionLabel={getOptionLabel}
        groupBy={({ userCouponId }) =>
          userCouponId
            ? tOrder("checkout.coupon.wallet")
            : tOrder("checkout.coupon.available")
        }
        id="coupon-autocomplete"
        inputValue={inputValue}
        isOptionEqualToValue={(option, selected) =>
          option.code === getOptionLabel(selected)
        }
        onBlur={onBlur}
        onChange={(_, newValue) => {
          if (!newValue) setCode("");

          const value = newValue
            ? typeof newValue === "string"
              ? newValue
              : newValue.code
            : "";
          onChange?.({ target: { name: name || "", value } });
        }}
        onClose={() => {
          hint.current = "";
        }}
        onInputChange={(_, newInputValue, reason) => {
          setCode(newInputValue);

          if (reason === "clear") hint.current = "";

          if (couponCode && (reason === "clear" || reason === "input")) {
            onChange?.({ target: { name: name || "", value: "" } });
          }
        }}
        onKeyDown={(event) => {
          // 代碼已套用時再按 Enter，瀏覽器會直接送出結帳表單
          if (event.key === "Enter") event.preventDefault();

          if (event.key === "Tab" && hint.current) {
            event.preventDefault();

            setCode(hint.current);
            hint.current = "";
          }
        }}
        options={availableCoupons}
        renderGroup={({ children, group, key }) => (
          <Box component="li" key={key}>
            <GroupHeader>{group}</GroupHeader>
            <GroupItems>{children}</GroupItems>
          </Box>
        )}
        renderInput={(params) => (
          <InputBox>
            <HintTypography>
              {hint.current &&
                inputValue + hint.current.slice(inputValue.length)}
            </HintTypography>
            <TextField
              {...params}
              {...textFieldProps}
              onChange={({ target: { value: newValue } }) => {
                const matchingOption = availableCoupons.find((option) => {
                  const label = getOptionLabel(option);

                  return (
                    label.length > newValue.length &&
                    label.toLowerCase().startsWith(newValue.toLowerCase())
                  );
                });

                hint.current =
                  newValue && matchingOption
                    ? getOptionLabel(matchingOption)
                    : "";
              }}
              slotProps={{
                ...params.slotProps,
                htmlInput: {
                  ...params.slotProps.htmlInput,
                  autoComplete: "new-password",
                },
                input: {
                  ...params.slotProps.input,
                  endAdornment: (
                    <>
                      {loading ? (
                        <CircularProgress size={20} />
                      ) : (
                        !disabled &&
                        !textFieldProps.error &&
                        couponCode && (
                          <StyledStack direction="row">
                            {discount && (
                              <Typography color="primary" variant="subtitle2">
                                -{formatMoney(Number(discount), menu?.currency)}
                              </Typography>
                            )}
                            <CheckCircle color="success" fontSize="small" />
                          </StyledStack>
                        )
                      )}
                      {params.slotProps.input.endAdornment}
                    </>
                  ),
                },
              }}
            />
          </InputBox>
        )}
        renderOption={(
          { key, ...optionProps },
          option,
          { inputValue },
          ownerState,
        ) => {
          const { minSubtotal } = option;
          const validUntil = couponValidUntil(
            option.validThrough,
            option.expiresAt,
          );
          const optionLabelText = ownerState.getOptionLabel(option);
          const searchValue = inputValue === couponCode ? "" : inputValue;
          const matches = match(optionLabelText, searchValue, {
            findAllOccurrences: true,
            insideWords: true,
          });
          const parts = parse(optionLabelText, matches);

          return (
            <ListItem key={key} {...optionProps}>
              <ListItemIcon>
                <LocalOffer fontSize="small" />
              </ListItemIcon>
              <ListItemText
                primary={
                  <Typography variant="subtitle2">
                    {parts.map(({ highlight, text }, index) => (
                      <HighlightTypography
                        component="span"
                        highlight={highlight}
                        key={index}
                        variant="subtitle2"
                      >
                        {text}
                      </HighlightTypography>
                    ))}
                  </Typography>
                }
                secondary={[
                  option.verificationRequired &&
                    tAuth("lineVerification.required"),
                  ...couponLimits(option, MAX_LIMIT_NAMES),
                  Number(minSubtotal) > 0 &&
                    tOrder("checkout.coupon.minSubtotal", {
                      amount: formatMoney(Number(minSubtotal), menu?.currency),
                    }),
                  validUntil &&
                    tOrder("checkout.coupon.validUntil", {
                      date: format.dateTime(validUntil, "dateTime"),
                    }),
                ]
                  .filter(Boolean)
                  .join(tCommon("middleDot"))}
              />
              <Typography color="primary" variant="subtitle2">
                {couponValue(option)}
              </Typography>
            </ListItem>
          );
        }}
        value={value}
      />
      {!tablet &&
        availableCoupons.some(
          ({ verificationRequired }) => verificationRequired,
        ) && (
          <LineVerificationButton variant="outlined">
            {tAuth("lineVerification.use")}
          </LineVerificationButton>
        )}
      {error && <ErrorAlert onRetry={() => mutate()} />}
    </>
  );
};

export default CouponAutocomplete;
