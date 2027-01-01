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
  textAlign: "left",

  [`& .${buttonClasses.startIcon}`]: {
    margin: 0,
  },
}));

const LabelBox = styled("span")({
  display: "flex",
  flexDirection: "column",
});

const AmountTypography = styled(Typography)({
  fontWeight: "bold",
  whiteSpace: "nowrap",
}) as typeof Typography;

const CaptionTypography = styled(Typography)(({ theme }) => ({
  lineHeight: theme.typography.pxToRem(16),
})) as typeof Typography;

interface AmountButtonProps extends Omit<ButtonProps, "children"> {
  amount: string;
  caption?: string;
  isAmountCurrent?: boolean;
}

const AmountButton = ({
  amount,
  caption,
  isAmountCurrent = true,
  ...rest
}: AmountButtonProps) => (
  <StyledButton loadingPosition="start" size="large" {...rest}>
    <LabelBox>
      <AmountTypography
        color={isAmountCurrent ? undefined : "textDisabled"}
        component="span"
        variant="subtitle1"
      >
        {amount}
      </AmountTypography>
      {caption && (
        <CaptionTypography
          color="textSecondary"
          component="span"
          variant="caption"
        >
          {caption}
        </CaptionTypography>
      )}
    </LabelBox>
  </StyledButton>
);

export default AmountButton;
