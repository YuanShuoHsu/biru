"use client";

import { HINT_HEIGHT } from "@/constants/hint";

import { Container, GlobalStyles, Paper } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledContainer = styled(Container)(({ theme }) => ({
  position: "sticky",
  bottom: theme.spacing(2),
  pointerEvents: "none",
  zIndex: theme.zIndex.appBar - 1,

  "body:has([data-bottom-hint]) &": {
    marginTop: `calc(var(${HINT_HEIGHT}) + ${theme.spacing(2)})`,
  },
}));

const BarPaper = styled(Paper)(({ theme }) => ({
  padding: theme.spacing(1),
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(1),
  pointerEvents: "auto",
}));

interface BottomBarProps {
  children: React.ReactNode;
  ref?: React.Ref<HTMLDivElement>;
  style?: React.CSSProperties;
}

const BottomBar = ({ children, ...rest }: BottomBarProps) => (
  <StyledContainer disableGutters maxWidth="sm" {...rest}>
    {/* https://www.w3.org/WAI/WCAG22/Techniques/css/C43 */}
    <GlobalStyles
      styles={(theme) => ({ html: { scrollPaddingBottom: theme.spacing(12) } })}
    />
    <BarPaper data-bottom-bar elevation={4}>
      {children}
    </BarPaper>
  </StyledContainer>
);

export default BottomBar;
