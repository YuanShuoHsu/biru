"use client";

import { useTranslations } from "next-intl";

import Game from "@/components/Game";

import { Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledStack = styled(Stack)(({ theme }) => ({
  width: "100%",
  padding: theme.spacing(2),
  alignItems: "center",
  gap: theme.spacing(4),
}));

const StyledTypography = styled(Typography)({
  fontWeight: "bold",
});

const Maintenance = () => {
  const tMaintenance = useTranslations("maintenance");

  return (
    <StyledStack>
      <StyledTypography color="primary" variant="h4">
        {tMaintenance("title")}
      </StyledTypography>
      <Game />
    </StyledStack>
  );
};

export default Maintenance;
