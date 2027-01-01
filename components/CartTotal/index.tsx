import { useTranslations } from "next-intl";

import { Box, Stack, Typography, type TypographyProps } from "@mui/material";
import { styled } from "@mui/material/styles";

const LabelTypography = styled(Typography)<TypographyProps>({
  flex: 1,
  whiteSpace: "nowrap",
});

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

interface CartTotalProps {
  amount: React.ReactNode;
  color?: TypographyProps["color"];
  originalAmount?: React.ReactNode;
}

const CartTotal = ({
  amount,
  color = "primary",
  originalAmount,
}: CartTotalProps) => {
  const tCommon = useTranslations("common");

  return (
    <>
      <LabelTypography component="span" variant="subtitle1">
        {tCommon("total")}
      </LabelTypography>
      <StyledStack direction="row">
        {originalAmount && (
          <OriginalPriceTypography color="textDisabled" variant="caption">
            {originalAmount}
          </OriginalPriceTypography>
        )}
        <AmountTypography color={color} component="span" variant="h6">
          {amount}
        </AmountTypography>
      </StyledStack>
      <StyledBox />
    </>
  );
};

export default CartTotal;
