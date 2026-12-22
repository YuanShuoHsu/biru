"use client";

import { Container, CssBaseline } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledMain = styled("main")(({ theme }) => ({
  flex: 1,
  display: "flex",
  backgroundColor: theme.vars.palette.background.default,
}));

const StyledContainer = styled(Container)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  justifyContent: "center",
  paddingBlock: theme.spacing(2),
}));

interface TabletLayoutProps {
  children: React.ReactNode;
}

const TabletLayout = ({ children }: TabletLayoutProps) => (
  <StyledMain>
    <CssBaseline />
    <StyledContainer maxWidth="sm">{children}</StyledContainer>
  </StyledMain>
);

export default TabletLayout;
