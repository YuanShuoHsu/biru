// https://mui.com/material-ui/react-tabs/#ScrollableTabsButtonAuto.tsx
// https://github.com/mui/material-ui/issues/10739

"use client";

import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import FeaturedSlider from "./FeaturedSlider";
import MenuCard from "./MenuCard";
import OrderBottomBar from "./OrderBottomBar";
import ResponsiveGrid from "./ResponsiveGrid";

import CartBadge from "@/components/CartBadge";
import OrderSearch from "@/components/OrderSearch";
import ViewToggleButtons from "@/components/ViewToggleButtons";

import {
  APP_BAR_TOOLBAR_HEIGHT,
  APP_BAR_TOOLBAR_HEIGHT_SM_UP,
  APP_BAR_TOOLBAR_HEIGHT_XS_UP_LANDSCAPE,
} from "@/constants/appBar";
import { API_ORDER_MODE, ORDER_MODE } from "@/constants/orderMode";
import { SCROLL_TRIGGER_THRESHOLD } from "@/constants/scroll";
import { FEATURED_MIN, FREQUENT, LATEST, TOP_SOLD } from "@/constants/tab";

import useInvalidCartItems from "@/hooks/useInvalidCartItems";
import { useOutsideAvailableHours } from "@/hooks/useOutsideAvailableHours";

import {
  Alert,
  Box,
  Button,
  Stack,
  Tab,
  Tabs,
  Typography,
  useScrollTrigger,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useCartStore } from "@/providers/cart-store-provider";
import { useMenuStore } from "@/providers/menu-store-provider";
import { useOrderSearchStore } from "@/providers/order-search-store-provider";
import { useJoinedSharedCart } from "@/providers/shared-cart-provider";

import type { OrderMenuItem } from "@/types/menus";
import type { FrequentItem } from "@/types/orders";
import type { RouteParams } from "@/types/routeParams";

import {
  findItemById,
  getLatestItems,
  getMenuItemAllergenStatus,
  getTopSoldItems,
  isMenuItemOrderable,
} from "@/utils/menus";

const TABS_HEIGHT = 48;
const CONTROLS_HEIGHT = 72;
const HEADER_HEIGHT = CONTROLS_HEIGHT + TABS_HEIGHT;

const HeaderBox = styled(Box, {
  shouldForwardProp: (prop) => prop !== "trigger",
})<{ trigger: boolean }>(({ theme, trigger }) => ({
  position: "sticky",
  top: trigger ? -CONTROLS_HEIGHT : APP_BAR_TOOLBAR_HEIGHT,
  backgroundColor: theme.vars.palette.background.paper,
  transition: theme.transitions.create("top"),
  zIndex: theme.zIndex.appBar - 1,
  borderRadius: theme.vars.shape.borderRadius,
  boxShadow: `inset 0 0 0 1px ${theme.vars.palette.divider}`,
  overflow: "hidden",
  display: "flex",
  flexDirection: "column",

  [`${theme.breakpoints.up("xs")} and (orientation: landscape)`]: {
    top: trigger ? -CONTROLS_HEIGHT : APP_BAR_TOOLBAR_HEIGHT_XS_UP_LANDSCAPE,
  },

  [theme.breakpoints.up("sm")]: {
    top: trigger ? 0 : APP_BAR_TOOLBAR_HEIGHT_SM_UP,
    flexDirection: "row-reverse",
    alignItems: "center",
  },
}));

const ControlsBox = styled(Box)(({ theme }) => ({
  padding: theme.spacing(2),
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(2),
}));

const StyledTabs = styled(Tabs)(({ theme }) => ({
  [theme.breakpoints.up("sm")]: {
    flex: 1,
    minWidth: 0,
  },
}));

const QuantityBadge = styled(CartBadge)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(0.5),

  "& .MuiBadge-badge": {
    position: "static",
    transform: "none",
  },

  "& .MuiBadge-invisible": {
    display: "none",
  },
}));

const NoResultsStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(1),
}));

const SectionBox = styled(Box)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(2),
  scrollMarginTop: `calc(${APP_BAR_TOOLBAR_HEIGHT + HEADER_HEIGHT}px + ${theme.spacing(2)})`,
  "--collapsed-header-height": `${TABS_HEIGHT}px`,

  [`${theme.breakpoints.up("xs")} and (orientation: landscape)`]: {
    scrollMarginTop: `calc(${APP_BAR_TOOLBAR_HEIGHT_XS_UP_LANDSCAPE + HEADER_HEIGHT}px + ${theme.spacing(2)})`,
  },

  [theme.breakpoints.up("sm")]: {
    scrollMarginTop: `calc(${APP_BAR_TOOLBAR_HEIGHT_SM_UP + CONTROLS_HEIGHT}px + ${theme.spacing(2)})`,
    "--collapsed-header-height": `${CONTROLS_HEIGHT}px`,
  },
}));

const SectionTypography = styled(Typography)(({ theme }) => ({
  paddingLeft: theme.spacing(1),
  borderLeft: `${theme.spacing(0.375)} solid ${theme.vars.palette.primary.main}`,
  fontWeight: "bold",
}));

interface OrderMenuContentProps {
  children?: React.ReactNode;
  frequentItems: FrequentItem[];
}

const OrderMenuContent = ({
  children,
  frequentItems,
}: OrderMenuContentProps) => {
  const [selectedId, setSelectedId] = useState("");

  const headerRef = useRef<HTMLDivElement>(null);
  const sectionRefs = useRef(new Map<string, HTMLDivElement>());
  const observerRef = useRef<IntersectionObserver | null>(null);
  const pendingRef = useRef<{
    id: string;
    timer?: ReturnType<typeof setTimeout>;
  }>({ id: "" });

  const { mode } = useParams<RouteParams<"mode">>();
  const isOutsideAvailableHours = useOutsideAvailableHours();

  const { cartItemsList } = useCartStore((state) => state);
  const joinedSharedCart = useJoinedSharedCart();
  const orderedItems = joinedSharedCart?.items ?? cartItemsList;
  const invalidCartItems = useInvalidCartItems();
  const invalidIds = new Set(
    joinedSharedCart
      ? []
      : invalidCartItems.map(({ menuItemId }) => menuItemId),
  );

  const { menu } = useMenuStore((state) => state);

  const {
    clearExcludedAllergens,
    excludedAllergens,
    orderSearchText,
    setShowUnconfirmedItems,
    showUnconfirmedItems,
  } = useOrderSearchStore((state) => state);
  const searchText = orderSearchText.trim().toLowerCase();

  const trigger = useScrollTrigger({
    threshold: SCROLL_TRIGGER_THRESHOLD,
  });

  const tOrder = useTranslations("order");

  const sections = menu?.sections || [];

  const frequentItemsById = new Map(
    frequentItems.map((item) => [item.menuItemId, item]),
  );
  const frequentMenuItems = frequentItems.flatMap(
    ({ menuItemId }) => findItemById(menu, menuItemId) ?? [],
  );

  const topSoldItems = getTopSoldItems(menu);
  const topSoldIds = new Set(topSoldItems.map(({ id }) => id));

  const latestItems = getLatestItems(menu);
  const latestIds = new Set(latestItems.map(({ id }) => id));

  const combinedSections = [
    ...(frequentMenuItems.length
      ? [
          {
            id: FREQUENT,
            menuItems: frequentMenuItems,
            name: tOrder("mode.storeSlug.tableNumber.frequent"),
          },
        ]
      : []),
    ...(topSoldItems.length
      ? [
          {
            id: TOP_SOLD,
            menuItems: topSoldItems,
            name: tOrder("mode.storeSlug.tableNumber.topSold"),
          },
        ]
      : []),
    ...(latestItems.length
      ? [
          {
            id: LATEST,
            menuItems: latestItems,
            name: tOrder("mode.storeSlug.tableNumber.latest"),
          },
        ]
      : []),
    ...sections,
  ];

  const isOrderable = (item: OrderMenuItem) =>
    isMenuItemOrderable(item, API_ORDER_MODE[mode], isOutsideAvailableHours);

  const getAllergenStatus = (item: OrderMenuItem) =>
    getMenuItemAllergenStatus(
      item,
      excludedAllergens,
      API_ORDER_MODE[mode],
      isOutsideAvailableHours,
    );

  const filterSections = (
    menuSections: typeof combinedSections,
    isShown: (item: OrderMenuItem) => boolean,
  ) =>
    menuSections
      .map((section) => ({
        ...section,
        menuItems: section.menuItems
          .filter(isShown)
          .toSorted((a, b) => Number(isOrderable(b)) - Number(isOrderable(a))),
      }))
      .filter(({ menuItems }) => menuItems.length > 0)
      .map((section) =>
        section.name.toLowerCase().includes(searchText)
          ? section
          : {
              ...section,
              menuItems: section.menuItems.filter(({ name }) =>
                name.toLowerCase().includes(searchText),
              ),
            },
      )
      .filter(
        ({ id, menuItems }) =>
          menuItems.length >=
          (id === TOP_SOLD || id === LATEST ? FEATURED_MIN : 1),
      );

  const filteredSections = filterSections(combinedSections, (item) => {
    const status = getAllergenStatus(item);

    return (
      !status ||
      status === "free" ||
      (showUnconfirmedItems && status === "unconfirmed")
    );
  });
  const unconfirmedCount = filterSections(
    sections,
    (item) => getAllergenStatus(item) === "unconfirmed",
  ).reduce((sum, { menuItems }) => sum + menuItems.length, 0);

  const getSectionQuantity = (menuItems: OrderMenuItem[]) => {
    const menuItemIds = new Set(menuItems.map(({ id }) => id));

    return orderedItems.reduce(
      (sum, { addOns, menuItemId, quantity }) =>
        sum +
        (menuItemIds.has(menuItemId) ||
        addOns.some((addOn) => menuItemIds.has(addOn.menuItemId))
          ? quantity
          : 0),
      0,
    );
  };

  const displayIndex = Math.max(
    0,
    filteredSections.findIndex(({ id }) => id === selectedId),
  );

  useEffect(() => {
    const pending = pendingRef.current;
    const offset =
      APP_BAR_TOOLBAR_HEIGHT +
      (headerRef.current?.offsetHeight ?? HEADER_HEIGHT);

    const observer = new IntersectionObserver(
      () => {
        let topId = "";
        let minTop = Infinity;
        for (const [id, section] of sectionRefs.current) {
          const { bottom, top } = section.getBoundingClientRect();
          if (bottom <= offset || top >= minTop) continue;

          minTop = top;
          topId = id;
        }
        if (!topId) return;

        if (!pending.id) return setSelectedId(topId);
        if (topId === pending.id) pending.id = "";
      },
      { rootMargin: `-${offset}px 0px 0px 0px` },
    );

    observerRef.current = observer;
    sectionRefs.current.forEach((section) => observer.observe(section));

    return () => {
      observer.disconnect();
      observerRef.current = null;
      clearTimeout(pending.timer);
    };
  }, []);

  const handleChange = (_: React.SyntheticEvent, newIndex: number) => {
    const { id } = filteredSections[newIndex];
    const section = sectionRefs.current.get(id);
    if (!section) return;

    setSelectedId(id);

    const pending = pendingRef.current;
    pending.id = id;
    clearTimeout(pending.timer);
    pending.timer = setTimeout(() => {
      pending.id = "";
    }, 1000);

    section.style.scrollMarginTop = "";
    const styles = getComputedStyle(section);
    const expandedMargin = parseFloat(styles.scrollMarginTop);
    const collapsedMargin =
      parseFloat(styles.getPropertyValue("--collapsed-header-height")) +
      parseFloat(styles.rowGap);
    const { top } = section.getBoundingClientRect();

    if (
      top > expandedMargin &&
      window.scrollY + top - collapsedMargin > SCROLL_TRIGGER_THRESHOLD
    )
      section.style.scrollMarginTop = `${collapsedMargin}px`;

    section.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <>
      {/* hook.js:608 Skipping auto-scroll behavior due to `position: sticky` or `position: fixed` on element */}
      {mode === ORDER_MODE.DineIn && <MenuCard />}
      <HeaderBox ref={headerRef} trigger={trigger}>
        <ControlsBox>
          <OrderSearch />
          <ViewToggleButtons />
        </ControlsBox>
        {!!filteredSections.length && (
          <StyledTabs
            aria-label={tOrder("mode.storeSlug.tableNumber.sections")}
            onChange={handleChange}
            scrollButtons="auto"
            value={displayIndex}
            variant="scrollable"
          >
            {filteredSections.map(({ id, menuItems, name }) => {
              const isFeatured =
                id === FREQUENT || id === TOP_SOLD || id === LATEST;
              const needsAdjustment =
                !isFeatured && menuItems.some(({ id }) => invalidIds.has(id));

              return (
                <Tab
                  key={id}
                  label={
                    isFeatured ? (
                      name
                    ) : (
                      <QuantityBadge
                        badgeContent={getSectionQuantity(menuItems)}
                        needsAdjustment={needsAdjustment}
                      >
                        {name}
                      </QuantityBadge>
                    )
                  }
                  title={
                    needsAdjustment ? tOrder("cart.hasInvalidItems") : undefined
                  }
                />
              );
            })}
          </StyledTabs>
        )}
      </HeaderBox>
      {!!excludedAllergens.length &&
        (!!filteredSections.length || !!unconfirmedCount) && (
          <Alert
            action={
              !!unconfirmedCount && (
                <Button
                  aria-expanded={showUnconfirmedItems}
                  color="inherit"
                  onClick={() => setShowUnconfirmedItems(!showUnconfirmedItems)}
                  size="small"
                >
                  {tOrder(
                    `mode.storeSlug.tableNumber.allergenFilter.${showUnconfirmedItems ? "hide" : "show"}`,
                    { count: unconfirmedCount },
                  )}
                </Button>
              )
            }
            severity="warning"
          >
            {tOrder("mode.storeSlug.tableNumber.allergenFilter.notice")}
          </Alert>
        )}
      {!filteredSections.length && (
        <NoResultsStack>
          <Typography color="textSecondary">
            {tOrder(
              unconfirmedCount
                ? "mode.storeSlug.tableNumber.allergenFilter.noneFree"
                : "mode.storeSlug.tableNumber.search.noResults",
            )}
          </Typography>
          {!!excludedAllergens.length && !unconfirmedCount && (
            <Button
              onClick={clearExcludedAllergens}
              size="small"
              variant="outlined"
            >
              {tOrder("mode.storeSlug.tableNumber.allergenFilter.clear")}
            </Button>
          )}
        </NoResultsStack>
      )}
      {filteredSections.map(({ id, menuItems, name }, sectionIndex) => (
        <SectionBox
          key={id}
          ref={(node: HTMLDivElement) => {
            sectionRefs.current.set(id, node);
            observerRef.current?.observe(node);

            return () => {
              observerRef.current?.unobserve(node);
              sectionRefs.current.delete(id);
            };
          }}
        >
          <SectionTypography color="primary" variant="subtitle1">
            {name}
          </SectionTypography>
          {id === FREQUENT || id === TOP_SOLD || id === LATEST ? (
            <FeaturedSlider
              frequentItems={id === FREQUENT ? frequentItemsById : undefined}
              invalidIds={invalidIds}
              latestIds={latestIds}
              menuItems={menuItems}
              priority={sectionIndex === 0}
              topSoldIds={topSoldIds}
            />
          ) : (
            <ResponsiveGrid
              invalidIds={invalidIds}
              latestIds={latestIds}
              menuItems={menuItems}
              priority={sectionIndex === 0}
              topSoldIds={topSoldIds}
            />
          )}
        </SectionBox>
      ))}
      {children}
      <OrderBottomBar />
    </>
  );
};

export default OrderMenuContent;
