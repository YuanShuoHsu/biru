"use client";

import { Button, type ButtonProps } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledButton = styled(Button)<ButtonProps>(({ theme }) => ({
  flexShrink: 0,
  paddingInline: theme.spacing(2),
  gap: theme.spacing(1),
  whiteSpace: "nowrap",
}));

const AmountSpan = styled("span", {
  shouldForwardProp: (prop) => prop !== "isCurrent",
})<{ isCurrent: boolean }>(({ isCurrent, theme }) => ({
  fontWeight: "bold",
  opacity: isCurrent ? undefined : theme.vars.palette.action.disabledOpacity,
}));

interface NextButtonProps extends ButtonProps {
  amount: string;
  isAmountCurrent?: boolean;
}

const NextButton = ({
  amount,
  children,
  isAmountCurrent = true,
  ...rest
}: NextButtonProps) => (
  <StyledButton size="large" variant="contained" {...rest}>
    {children} <AmountSpan isCurrent={isAmountCurrent}>{amount}</AmountSpan>
  </StyledButton>
);

export default NextButton;
