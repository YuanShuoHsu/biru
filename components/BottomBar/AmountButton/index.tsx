"use client";

import {
  Button,
  buttonClasses,
  type ButtonProps,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledButton = styled(Button)<ButtonProps>(({ theme }) => ({
  flex: "1 0 auto",
  justifyContent: "flex-start",
  gap: theme.spacing(2),

  [`& .${buttonClasses.startIcon}`]: {
    margin: 0,
  },
}));

const StyledTypography = styled(Typography)({
  fontWeight: "bold",
  whiteSpace: "nowrap",
});

interface AmountButtonProps extends Omit<ButtonProps, "children"> {
  amount: string;
  isAmountCurrent: boolean;
}

const AmountButton = ({
  amount,
  isAmountCurrent,
  ...rest
}: AmountButtonProps) => (
  <StyledButton size="large" {...rest}>
    <StyledTypography
      color={isAmountCurrent ? undefined : "textDisabled"}
      variant="subtitle1"
    >
      {amount}
    </StyledTypography>
  </StyledButton>
);

export default AmountButton;
