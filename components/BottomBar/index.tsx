"use client";

import { BOTTOM_NAVIGATION_HEIGHT } from "@/constants/bottomNavigation";
import { HINT_HEIGHT } from "@/constants/hint";

import { Container, GlobalStyles, Paper } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledContainer = styled(Container)(({ theme }) => ({
  position: "sticky",
  bottom: `calc(var(${BOTTOM_NAVIGATION_HEIGHT}, 0px) + ${theme.spacing(2)})`,
  transition: theme.transitions.create("bottom"),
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
  showsNavigation?: boolean;
  style?: React.CSSProperties;
}

const BottomBar = ({
  children,
  showsNavigation = false,
  ...rest
}: BottomBarProps) => (
  <StyledContainer disableGutters maxWidth="sm" {...rest}>
    {/* https://www.w3.org/WAI/WCAG22/Techniques/css/C43 */}
    <GlobalStyles
      styles={(theme) => ({ html: { scrollPaddingBottom: theme.spacing(12) } })}
    />
    <BarPaper data-bottom-bar={showsNavigation ? undefined : ""} elevation={4}>
      {children}
    </BarPaper>
  </StyledContainer>
);

export default BottomBar;
