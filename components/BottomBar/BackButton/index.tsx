"use client";

import { KeyboardArrowLeft } from "@mui/icons-material";
import { Button, type ButtonProps } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledButton = styled(Button)<ButtonProps>(({ theme }) => ({
  flex: 1,
  minWidth: 0,
  paddingInline: theme.spacing(1),
  justifyContent: "flex-start",
}));

// 放不下時文字換到第二行被裁掉，只留箭頭，不顯示半截的字
const LabelBox = styled("span")(({ theme }) => ({
  height: theme.spacing(3),
  display: "flex",
  alignItems: "center",
  flexWrap: "wrap",
  columnGap: theme.spacing(0.5),
  lineHeight: theme.spacing(3),
  textAlign: "left",
  whiteSpace: "nowrap",
  overflow: "hidden",
}));

const BackButton = ({ children, ...rest }: ButtonProps) => (
  <StyledButton size="large" {...rest}>
    <LabelBox>
      <KeyboardArrowLeft fontSize="small" />
      <span>{children}</span>
    </LabelBox>
  </StyledButton>
);

export default BackButton;
