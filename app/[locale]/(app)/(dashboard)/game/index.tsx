"use client";

import Game from "@/components/Game";

import { Box } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledBox = styled(Box)(({ theme }) => ({
  width: "100%",
  maxWidth: theme.spacing(90),
  marginBottom: "auto",
  marginInline: "auto",
}));

const GameContent = () => (
  <StyledBox>
    <Game autoFocus />
  </StyledBox>
);

export default GameContent;
