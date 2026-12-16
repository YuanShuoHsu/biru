"use client";

import { Skeleton, Stack } from "@mui/material";
import { styled } from "@mui/material/styles";

const ActionsStack = styled(Stack)({
  justifyContent: "space-between",
});

const ButtonSkeleton = styled(Skeleton)(({ theme }) => ({
  width: theme.spacing(17),
  height: theme.spacing(4.5),
}));

const AccordionSkeleton = styled(Skeleton)(({ theme }) => ({
  height: theme.spacing(16),
}));

const OrderModeOrganizationSlugCartLoading = () => (
  <>
    <ButtonSkeleton aria-busy variant="rounded" />
    <AccordionSkeleton variant="rounded" />
    <ActionsStack direction="row">
      <ButtonSkeleton variant="rounded" />
      <ButtonSkeleton variant="rounded" />
    </ActionsStack>
  </>
);

export default OrderModeOrganizationSlugCartLoading;
