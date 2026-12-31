"use client";

import VoucherTabs from "@/components/VoucherTabs";

import { Container } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledContainer = styled(Container)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(2),
}));

const PrepaidTabsLayout = ({ children }: { children: React.ReactNode }) => (
  <StyledContainer disableGutters maxWidth="md">
    <VoucherTabs />
    {children}
  </StyledContainer>
);

export default PrepaidTabsLayout;
