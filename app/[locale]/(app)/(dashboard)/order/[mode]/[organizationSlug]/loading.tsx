"use client";

import { useParams, useSearchParams } from "next/navigation";

import { ActionStack, ButtonStack, StyledStack } from "./styled";

import CardSkeletons from "@/components/CardSkeletons";

import { ORDER_MODE } from "@/constants/orderMode";
import { ViewGridSizes } from "@/constants/view";

import { Grid, Skeleton } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useViewStore } from "@/providers/view-store-provider";

import type { RouteParams } from "@/types/routeParams";

const ITEM_COUNT = 6;
const PARTY_SIZE_PROMPT_HEIGHT = 256;
const MENU_CARD_HEIGHT = 141;

const ChipSkeleton = styled(Skeleton)(({ theme }) => ({
  width: theme.spacing(21),
  height: theme.spacing(4),
  borderRadius: theme.spacing(2),
}));

const TableNumberSkeleton = styled(Skeleton)(({ theme }) => ({
  width: theme.spacing(8.75),
  height: theme.spacing(5.25),
}));

const PartySizeSkeleton = styled(Skeleton)(({ theme }) => ({
  flex: 1,
  height: theme.spacing(5),

  [theme.breakpoints.up("sm")]: {
    flex: "none",
    width: theme.spacing(30),
  },
}));

const ButtonSkeleton = styled(Skeleton)(({ theme }) => ({
  flexBasis: 0,
  height: theme.spacing(5.25),
}));

const HeaderSkeleton = styled(Skeleton)(({ theme }) => ({
  height: theme.spacing(15),

  [theme.breakpoints.up("sm")]: {
    height: theme.spacing(9),
  },
}));

const SectionTitleSkeleton = styled(Skeleton)(({ theme }) => ({
  width: theme.spacing(12),
  height: theme.spacing(3.5),
}));

const ItemSkeleton = styled(Skeleton, {
  shouldForwardProp: (prop) => prop !== "isList",
})<{ isList: boolean }>(({ isList, theme }) => ({
  height: isList ? theme.spacing(14) : "auto",
  aspectRatio: isList ? undefined : "4/5",
}));

const OrderModeOrganizationSlugLoading = () => {
  const { mode } = useParams<RouteParams<"mode">>();
  const searchParams = useSearchParams();

  const view = useViewStore((state) => state.view);

  const isDineIn = mode === ORDER_MODE.DineIn;

  if (isDineIn && !searchParams.has("partySize"))
    return (
      <>
        <ActionStack aria-busy direction="row">
          <TableNumberSkeleton variant="rounded" />
        </ActionStack>
        <CardSkeletons heights={[PARTY_SIZE_PROMPT_HEIGHT]} />
      </>
    );

  return (
    <>
      {isDineIn && (
        <StyledStack direction="row">
          <TableNumberSkeleton variant="rounded" />
          <PartySizeSkeleton variant="rounded" />
        </StyledStack>
      )}
      <ActionStack aria-busy direction="row">
        <ChipSkeleton variant="rounded" />
        {mode === ORDER_MODE.Pickup && <ChipSkeleton variant="rounded" />}
      </ActionStack>
      <ButtonStack direction="row">
        {isDineIn && <ButtonSkeleton variant="rounded" />}
        <ButtonSkeleton variant="rounded" />
      </ButtonStack>
      {isDineIn && <CardSkeletons heights={[MENU_CARD_HEIGHT]} />}
      <HeaderSkeleton variant="rounded" />
      <SectionTitleSkeleton variant="rounded" />
      <Grid container spacing={2}>
        {Array.from({ length: ITEM_COUNT }, (_, index) => (
          <Grid key={index} size={ViewGridSizes[view]}>
            <ItemSkeleton isList={view === "list"} variant="rounded" />
          </Grid>
        ))}
      </Grid>
    </>
  );
};

export default OrderModeOrganizationSlugLoading;
