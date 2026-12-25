"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import useSWR from "swr";

import { joinMenuRoom, menuSocket } from "@/app/socket";

import { MODE_COLORS } from "@/constants/orderMode";
import { STATUS_COLORS } from "@/constants/orders";
import { STORE_TIMEZONE } from "@/constants/timezone";

import { useOrderModeLabel } from "@/hooks/useOrderModeLabel";
import { useOrderReadyAlert } from "@/hooks/useOrderReadyAlert";
import { useSocketConnection } from "@/hooks/useSocketConnection";
import { useWakeLock } from "@/hooks/useWakeLock";

import {
  Card,
  CardHeader,
  Chip,
  type ChipProps,
  Divider,
  Grid,
  List,
  ListItem,
  ListItemText,
  Stack,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { styled, type Theme } from "@mui/material/styles";

import { orderBoardStatusValues } from "@/types/api";
import type { OrderBoardItem } from "@/types/orders";
import type { OrganizationResponse } from "@/types/organizations";

import { coalesce } from "@/utils/coalesce";

const POLL_INTERVAL_MS = 15_000;

const StyledContainerGrid = styled(Grid)(({ theme }) => ({
  flex: 1,
  minHeight: 0,

  [theme.breakpoints.up("md")]: {
    flexWrap: "nowrap",
  },
}));

const StyledColumnGrid = styled(Grid)({
  alignSelf: "stretch",
});

const StyledCard = styled(Card, {
  shouldForwardProp: (prop) => prop !== "color",
})<{ color: ChipProps["color"] }>(({ color, theme }) => ({
  height: "100%",
  display: "flex",
  flexDirection: "column",
  overflow: "hidden",

  ...(color &&
    color !== "default" && {
      borderTop: `3px solid ${theme.vars.palette[color].main}`,
    }),
}));

const StyledCardHeader = styled(CardHeader<"div", object, "h2">, {
  shouldForwardProp: (prop) => prop !== "color",
})<{ color: ChipProps["color"] }>(({ color, theme }) =>
  color && color !== "default"
    ? {
        backgroundColor: `rgba(${theme.vars.palette[color].mainChannel} / 0.12)`,
      }
    : {},
);

const StyledList = styled(List)({
  flex: 1,
  minHeight: 0,
  overflowY: "auto",
});

const StyledEmptyTypography = styled(Typography)(({ theme }) => ({
  padding: theme.spacing(2),
  textAlign: "center",
}));

const StyledListItem = styled(ListItem, {
  shouldForwardProp: (prop) => prop !== "mine",
})<{ mine?: boolean }>(({ mine, theme }) => ({
  ...(mine && {
    outline: `3px solid ${theme.vars.palette.primary.main}`,
    outlineOffset: -3,
  }),
}));

const StyledStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  justifyContent: "space-between",
  alignItems: "center",
  columnGap: theme.spacing(1),
}));

const scrollIntoCenter = (node: HTMLLIElement) => {
  const frame = requestAnimationFrame(() =>
    node.scrollIntoView({ behavior: "smooth", block: "center" }),
  );

  return () => cancelAnimationFrame(frame);
};

interface OrderBoardProps {
  items: OrderBoardItem[];
  organization: OrganizationResponse;
}

const OrderBoard = ({ items: initialItems, organization }: OrderBoardProps) => {
  const getOrderModeLabel = useOrderModeLabel();

  const format = useFormatter();

  const tCommon = useTranslations("common");
  const tOrder = useTranslations("order");

  const searchParams = useSearchParams();
  const orderId = searchParams.get("orderId");

  const { isConnected } = useSocketConnection(menuSocket);
  const isPhone = useMediaQuery((theme: Theme) => theme.breakpoints.down("sm"));
  useWakeLock(!orderId && !isPhone);

  const { data: items = initialItems, mutate } = useSWR<OrderBoardItem[]>(
    `/api/organizations/${organization.slug}/orders/board`,
    {
      fallbackData: initialItems,
      revalidateOnMount: false,
      refreshInterval: isConnected ? 0 : POLL_INTERVAL_MS,
    },
  );

  useOrderReadyAlert(items.find((item) => item.orderId === orderId) ?? null);

  useEffect(() => {
    if (!isConnected) return;

    const stopJoining = joinMenuRoom<OrderBoardItem[]>(
      "joinPublicOrdersBoard",
      { organizationId: organization.id },
      {
        onError: () => mutate(),
        onJoined: (joined) => mutate(joined, false),
      },
    );

    const coalescedUpdate = coalesce(() => void mutate());

    menuSocket.on("orderBoardUpdated", coalescedUpdate.run);

    return () => {
      stopJoining();
      menuSocket.off("orderBoardUpdated", coalescedUpdate.run);
      coalescedUpdate.cancel();
      menuSocket.emit("leavePublicOrdersBoard", {
        organizationId: organization.id,
      });
    };
  }, [isConnected, mutate, organization.id]);

  return (
    <StyledContainerGrid container spacing={2}>
      {orderBoardStatusValues.map((status) => {
        const columnItems = items.filter((item) => item.orderStatus === status);
        const statusLabel = tOrder(`board.status.${status}`);

        return (
          <StyledColumnGrid key={status} size={{ xs: 12, md: 4 }}>
            <StyledCard color={STATUS_COLORS[status]} variant="outlined">
              <StyledCardHeader
                color={STATUS_COLORS[status]}
                slotProps={{
                  subheader: { variant: "body2" },
                  title: { component: "h2", variant: "body2" },
                }}
                subheader={tOrder("board.count", { count: columnItems.length })}
                title={statusLabel}
              />
              <Divider />
              <StyledList disablePadding>
                {columnItems.length ? (
                  columnItems.map((item, index) => (
                    <StyledListItem
                      divider={index < columnItems.length - 1}
                      key={item.orderId}
                      mine={item.orderId === orderId}
                      ref={
                        item.orderId === orderId ? scrollIntoCenter : undefined
                      }
                    >
                      <ListItemText
                        primary={
                          <StyledStack direction="row">
                            <Typography variant="body1">
                              {item.orderNumber}
                            </Typography>
                            <Chip
                              color={MODE_COLORS[item.mode]}
                              label={[
                                getOrderModeLabel(item.mode, item.tableNumber),
                                item.pickupTime &&
                                  format.dateTime(
                                    new Date(item.pickupTime),
                                    "time",
                                    { timeZone: STORE_TIMEZONE },
                                  ),
                              ]
                                .filter(Boolean)
                                .join(tCommon("delimiter"))}
                              size="small"
                              variant="outlined"
                            />
                          </StyledStack>
                        }
                        secondary={
                          [
                            item.orderId === orderId && tOrder("board.mine"),
                            item.customerProvidedCup &&
                              item.orderStatus !== "OrderPickupAvailable" &&
                              tOrder("ownCupNotice"),
                          ]
                            .filter(Boolean)
                            .join(tCommon("delimiter")) || null
                        }
                        slotProps={{ primary: { component: "div" } }}
                      />
                    </StyledListItem>
                  ))
                ) : (
                  <StyledEmptyTypography color="textSecondary" variant="body2">
                    {tOrder("board.empty")}
                  </StyledEmptyTypography>
                )}
              </StyledList>
            </StyledCard>
          </StyledColumnGrid>
        );
      })}
    </StyledContainerGrid>
  );
};

export default OrderBoard;
