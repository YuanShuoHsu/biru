"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import useSWR from "swr";

import { joinMenuRoom, menuSocket } from "@/app/socket";

import { MODE_COLORS } from "@/constants/orderMode";
import { STATUS_COLORS } from "@/constants/orders";
import { STORE_TIMEZONE } from "@/constants/timezone";

import { useFullscreen } from "@/hooks/useFullscreen";
import { useOrderModeLabel } from "@/hooks/useOrderModeLabel";
import { useOrderReadyAlert } from "@/hooks/useOrderReadyAlert";
import { useSocketConnection } from "@/hooks/useSocketConnection";
import { useWakeLock } from "@/hooks/useWakeLock";

import { Fullscreen, FullscreenExit } from "@mui/icons-material";
import {
  Box,
  Button,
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
import { keyframes, styled, type Theme } from "@mui/material/styles";

import type { OrderBoardItem, OrderStatus } from "@/types/orders";
import type { OrganizationResponse } from "@/types/organizations";

import { coalesce } from "@/utils/coalesce";

const POLL_INTERVAL_MS = 15_000;

const PREPARATION_STATUSES = [
  "OrderProcessing",
  "OrderPickupAvailable",
] satisfies OrderStatus[];

const BOARD_STATUSES = [
  ...PREPARATION_STATUSES,
  "OrderPaymentDue",
] satisfies OrderStatus[];

const readyFlash = keyframes({
  "50%": { backgroundColor: "var(--ready-flash-color)" },
});

const StyledBoardBox = styled(Box)(({ theme }) => ({
  flex: 1,
  minHeight: 0,
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(2),

  "&:fullscreen": {
    padding: theme.spacing(3),
    backgroundColor: theme.vars.palette.background.default,
  },
}));

const StyledHeaderStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  justifyContent: "flex-end",
  alignItems: "center",
  gap: theme.spacing(1),
}));

const StyledStoreTypography = styled(Typography)({
  marginInlineEnd: "auto",
});

const StyledContainerGrid = styled(Grid)(({ theme }) => ({
  flex: 1,
  minHeight: 0,

  ":fullscreen > &": {
    flexWrap: "nowrap",
  },

  [theme.breakpoints.up("md")]: {
    flexWrap: "nowrap",
  },
}));

const StyledColumnGrid = styled(Grid)({
  alignSelf: "stretch",
  minHeight: 0,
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

const StyledList = styled(List, {
  shouldForwardProp: (prop) => prop !== "large",
})<{ large: boolean }>(({ large }) => ({
  flex: 1,
  minHeight: 0,
  overflowY: "auto",

  ...(large && {
    display: "flex",
    flexWrap: "wrap",
    alignContent: "flex-start",
  }),
}));

const StyledLargeNumberTypography = styled(Typography)({
  fontSize: "clamp(2.5rem, 7vw, 8rem)",
  lineHeight: 1.2,
}) as typeof Typography;

const StyledEmptyTypography = styled(Typography)(({ theme }) => ({
  padding: theme.spacing(2),
  textAlign: "center",
}));

const StyledListItem = styled(ListItem, {
  shouldForwardProp: (prop) =>
    prop !== "large" && prop !== "mine" && prop !== "ready",
})<{ large: boolean; mine: boolean; ready: boolean }>(
  ({ large, mine, ready, theme }) => ({
    ...(mine && {
      outline: `3px solid ${theme.vars.palette.primary.main}`,
      outlineOffset: -3,
    }),

    ...(large && {
      width: "auto",
    }),

    ...(ready && {
      "--ready-flash-color": `rgba(${theme.vars.palette.success.mainChannel} / 0.4)`,

      "@media (prefers-reduced-motion: no-preference)": {
        animation: `${readyFlash} 1s ease-in-out 10`,
      },
    }),
  }),
);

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
  children?: React.ReactNode;
  items: OrderBoardItem[];
  organization: OrganizationResponse;
}

const OrderBoard = ({
  children,
  items: initialItems,
  organization,
}: OrderBoardProps) => {
  const boardRef = useRef<HTMLDivElement>(null);
  const { isFullscreen, isSupported, toggleFullscreen } =
    useFullscreen(boardRef);

  const getOrderModeLabel = useOrderModeLabel();

  const format = useFormatter();

  const tCommon = useTranslations("common");
  const tOrder = useTranslations("order");

  const searchParams = useSearchParams();
  const orderId = searchParams.get("orderId");

  const { isConnected } = useSocketConnection(menuSocket);
  const isPhone = useMediaQuery((theme: Theme) => theme.breakpoints.down("sm"));
  useWakeLock(isFullscreen || (!orderId && !isPhone));

  const [initialReadyIds] = useState(
    () =>
      new Set(
        initialItems
          .filter(({ orderStatus }) => orderStatus === "OrderPickupAvailable")
          .map(({ orderId }) => orderId),
      ),
  );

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
    <StyledBoardBox ref={boardRef}>
      <StyledHeaderStack direction="row">
        {isFullscreen && (
          <StyledStoreTypography variant="h5">
            {organization.name}
          </StyledStoreTypography>
        )}
        {children}
        {isSupported && (
          <Button
            onClick={toggleFullscreen}
            startIcon={isFullscreen ? <FullscreenExit /> : <Fullscreen />}
          >
            {tOrder(
              isFullscreen ? "board.fullscreen.exit" : "board.fullscreen.enter",
            )}
          </Button>
        )}
      </StyledHeaderStack>
      <StyledContainerGrid container spacing={2}>
        {(isFullscreen ? PREPARATION_STATUSES : BOARD_STATUSES).map(
          (status) => {
            const columnItems = items.filter(
              (item) => item.orderStatus === status,
            );
            const statusLabel = tOrder(`board.status.${status}`);

            return (
              <StyledColumnGrid
                key={status}
                size={
                  isFullscreen
                    ? 6
                    : { xs: status === "OrderPaymentDue" ? 12 : 6, md: 4 }
                }
              >
                <StyledCard color={STATUS_COLORS[status]} variant="outlined">
                  <StyledCardHeader
                    color={STATUS_COLORS[status]}
                    slotProps={{
                      subheader: { variant: "body2" },
                      title: {
                        component: "h2",
                        variant: isFullscreen ? "h4" : "body2",
                      },
                    }}
                    subheader={tOrder("board.count", {
                      count: columnItems.length,
                    })}
                    title={statusLabel}
                  />
                  <Divider />
                  <StyledList disablePadding large={isFullscreen}>
                    {columnItems.length ? (
                      columnItems.map((item, index) => (
                        <StyledListItem
                          divider={
                            !isFullscreen && index < columnItems.length - 1
                          }
                          key={item.orderId}
                          large={isFullscreen}
                          mine={item.orderId === orderId}
                          ready={
                            status === "OrderPickupAvailable" &&
                            !initialReadyIds.has(item.orderId)
                          }
                          ref={
                            item.orderId === orderId
                              ? scrollIntoCenter
                              : undefined
                          }
                        >
                          {isFullscreen ? (
                            <StyledLargeNumberTypography component="div">
                              {item.orderNumber}
                            </StyledLargeNumberTypography>
                          ) : (
                            <ListItemText
                              primary={
                                <StyledStack direction="row">
                                  <Typography component="div" variant="h5">
                                    {item.orderNumber}
                                  </Typography>
                                  <Chip
                                    color={MODE_COLORS[item.mode]}
                                    label={[
                                      getOrderModeLabel(
                                        item.mode,
                                        item.tableNumber,
                                      ),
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
                                  item.orderId === orderId &&
                                    tOrder("board.mine"),
                                  item.customerProvidedCup &&
                                    item.orderStatus !==
                                      "OrderPickupAvailable" &&
                                    tOrder("ownCupNotice"),
                                ]
                                  .filter(Boolean)
                                  .join(tCommon("delimiter")) || null
                              }
                              slotProps={{ primary: { component: "div" } }}
                            />
                          )}
                        </StyledListItem>
                      ))
                    ) : (
                      <StyledEmptyTypography
                        color="textSecondary"
                        variant="body2"
                      >
                        {tOrder("board.empty")}
                      </StyledEmptyTypography>
                    )}
                  </StyledList>
                </StyledCard>
              </StyledColumnGrid>
            );
          },
        )}
      </StyledContainerGrid>
    </StyledBoardBox>
  );
};

export default OrderBoard;
