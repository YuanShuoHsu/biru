"use client";

import CardSkeletons from "@/components/CardSkeletons";

import { Stack } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledStack = styled(Stack)(({ theme }) => ({
  alignSelf: "center",
  gap: theme.spacing(2),
  maxWidth: theme.breakpoints.values.sm,
  width: "100%",
}));

const CenteredCardSkeletons = (
  props: React.ComponentProps<typeof CardSkeletons>,
) => (
  <StyledStack>
    <CardSkeletons {...props} />
  </StyledStack>
);

export default CenteredCardSkeletons;
