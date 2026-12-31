"use client";

import { Container } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledContainer = styled(Container)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(2),
}));

const VouchersClaimLayout = ({ children }: { children: React.ReactNode }) => (
  <StyledContainer disableGutters maxWidth="md">
    {children}
  </StyledContainer>
);

export default VouchersClaimLayout;
