"use client";

import BottomBar from "@/components/BottomBar";

import { Skeleton } from "@mui/material";
import { styled } from "@mui/material/styles";

const BackSkeleton = styled(Skeleton)(({ theme }) => ({
  width: theme.spacing(14),
  height: theme.spacing(5.25),
}));

const NextSkeleton = styled(Skeleton)(({ theme }) => ({
  width: theme.spacing(17),
  height: theme.spacing(5.25),
  marginLeft: "auto",
}));

const BottomBarSkeleton = (
  props: Pick<React.ComponentProps<typeof BottomBar>, "showsNavigation">,
) => (
  <BottomBar {...props}>
    <BackSkeleton variant="rounded" />
    <NextSkeleton variant="rounded" />
  </BottomBar>
);

export default BottomBarSkeleton;
