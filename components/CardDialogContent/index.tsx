import { useFormatter, useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { enqueueSnackbar } from "notistack";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import type { Swiper as SwiperClass } from "swiper";

import { type AddToCartFormInput, useAddToCartFormSchema } from "./definitions";

import ComboUpgradeList from "@/components/ComboUpgradeList";
import FormBox from "@/components/FormBox";
import ListCheckboxGroup from "@/components/ListCheckboxGroup";
import ListRadioGroup from "@/components/ListRadioGroup";
import MediaGallery from "@/components/MediaGallery";
import { updateGallery } from "@/components/MediaGallery/updateGallery";
import MenuItemIcons from "@/components/MenuItemIcons";
import MenuItemLabels from "@/components/MenuItemLabels";
import NumberSpinner from "@/components/NumberSpinner";

import { MAX_QUANTITY } from "@/constants/cart";
import { API_ORDER_MODE } from "@/constants/orderMode";
import { STORE_TIMEZONE } from "@/constants/timezone";

import { useAvailableHoursLabel } from "@/hooks/useAvailableHoursLabel";
import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useOpeningHoursText } from "@/hooks/useOpeningHoursText";
import { useOutsideAvailableHours } from "@/hooks/useOutsideAvailableHours";
import { usePurchasedToday } from "@/hooks/usePurchasedToday";
import { useServingTemperatureLabel } from "@/hooks/useServingTemperatureLabel";
import { useSharedCartData } from "@/hooks/useSharedCart";
import { useSharedCartAction } from "@/hooks/useSharedCartAction";

import { zodResolver } from "@hookform/resolvers/zod";

import { AccessTime, EventAvailable } from "@mui/icons-material";
import {
  Alert,
  Avatar,
  Chip,
  Collapse,
  Divider,
  Stack,
  Typography,
  type TypographyProps,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useCartStore } from "@/providers/cart-store-provider";
import { useDialogStore } from "@/providers/dialog-store-provider";
import { useOrderSearchStore } from "@/providers/order-search-store-provider";
import { useTablet } from "@/providers/tablet-provider";

import type { CartItem } from "@/stores/cart-store";

import { sweetnessLevelValues } from "@/types/api";
import type {
  ItemAvailability,
  OrderMenu,
  OrderMenuComboGroup,
  OrderMenuItem,
  OrderMenuModifier,
  OrderMenuModifierGroup,
  ServingTemperature,
  ServingTemperatureLevel,
  Sweetness,
  SweetnessLevel,
} from "@/types/menus";
import type { ApiOrderMode } from "@/types/orderMode";
import type { FrequentItem } from "@/types/orders";
import type { RouteParams } from "@/types/routeParams";

import { getErrorMessage } from "@/utils/errors";
import {
  ADD_ON_OPTION_ID,
  allowsServingTemperatureLevel,
  type ComboUpgrade,
  getActivePromo,
  getChoiceAllergenStatus,
  getAddOnsCap,
  getComboUpgrades,
  getGalleryMedia,
  getGroupsExtraCost,
  getItemKey,
  getItemModifiers,
  getLatestItems,
  getMenuItemAllergenStatus,
  getMenuItemOptions,
  getModifiersCap,
  getModifierServings,
  getModifierTotalQuantity,
  getOfferPurchaseLimit,
  getOfferStock,
  getOptionCost,
  getOptionKey,
  getOptionPrice,
  getOtherPromotions,
  getConflictingModifiers,
  getMissingRequiredModifiers,
  getRequiredSelectionCount,
  getSelectedLabels,
  getSelectedModifierIds,
  getSelectedOptions,
  getServingTemperatureLevels,
  getTopSoldItems,
  hasUnsatisfiableModifierGroup,
  isModifierOnItem,
  isStockLeftShown,
  type MenuItemOption,
  mergeLimits,
  pruneModifierSelections,
} from "@/utils/menus";
import {
  getSharedCartInMode,
  getSharedCartItemTotalQuantity,
} from "@/utils/sharedCarts";

const ALLERGEN_STATUS_LABELS = {
  contains: "contains",
  free: "free",
  unconfirmed: "askStaff",
} as const;

const WrapTypography = styled(Typography)({
  overflowWrap: "anywhere",
});

const DietStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  gap: theme.spacing(0.5),
}));

const MetaStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  alignSelf: "flex-start",
  gap: theme.spacing(0.5),
}));

const AddOnOptionsStack = styled(Stack)(({ theme }) => ({
  padding: theme.spacing(1, 2, 2),
  gap: theme.spacing(2),
}));

const AddOnAvatar = styled(Avatar, {
  shouldForwardProp: (prop) => prop !== "disabled",
})<{ disabled: boolean }>(({ disabled, theme }) => ({
  width: theme.spacing(7),
  height: theme.spacing(7),
  backgroundColor: theme.vars.palette.action.hover,
  ...(disabled && {
    opacity: theme.palette.action.disabledOpacity,
  }),
}));

const FooterStack = styled(Stack)(({ theme }) => ({
  position: "sticky",
  zIndex: 2,
  bottom: theme.spacing(-2),
  alignItems: "center",
  gap: theme.spacing(2),
  marginInline: theme.spacing(-2),
  marginBottom: theme.spacing(-2),
  padding: theme.spacing(1, 2),
  borderTop: `1px solid ${theme.vars.palette.divider}`,
  backgroundColor: theme.vars.palette.background.paper,
  backgroundImage: "var(--Paper-overlay)",
}));

const PriceStack = styled(Stack)({
  flexShrink: 0,
});

const OriginalPriceTypography = styled(Typography, {
  shouldForwardProp: (prop) => prop !== "isPromo",
})<{ isPromo: boolean }>(({ isPromo }) => ({
  fontWeight: "bold",

  ...(isPromo && {
    textDecoration: "line-through",
    lineHeight: 1.2,
  }),
}));

const PriceTypography = styled(Typography)<TypographyProps>({
  fontWeight: "bold",
});

const StyledNumberSpinner = styled(NumberSpinner)({
  flex: 1,
});

const focusFirstError = (form: HTMLFormElement | null) => {
  const group = form?.querySelector(
    ".MuiFormHelperText-root.Mui-error",
  )?.parentElement;

  group?.scrollIntoView({ behavior: "smooth", block: "center" });
  group
    ?.querySelector<HTMLInputElement>("input:not(:disabled)")
    ?.focus({ preventScroll: true });
};

const isRecommendedModifier = (
  { spiceLevel }: OrderMenuModifier,
  item: OrderMenuItem | MenuItemOption["item"],
) => !!spiceLevel && spiceLevel === item.recommendedSpiceLevel;

interface CardDialogContentProps {
  cartItem?: CartItem;
  frequentItem?: FrequentItem;
  isLatest: boolean;
  isTopSold: boolean;
  // 對話框掛在 MenuStoreProvider 外面，菜單要由開啟的元件傳入
  menu: OrderMenu | null;
  menuItem: OrderMenuItem;
  upgradedItem?: CartItem;
}

const CardDialogContent = ({
  cartItem,
  frequentItem,
  isLatest,
  isTopSold,
  menu,
  menuItem,
  upgradedItem,
}: CardDialogContentProps) => {
  const {
    id,
    name,
    description,
    offers,
    suitableForDiet,
    nutrition,
    drinkFacts,
    comboGroups,
    modifierGroups,
    servingTemperatures,
    recommendedServingTemperatureLevel,
    sweetness,
    fixedSweetnessLevel,
    recommendedSweetnessLevel,
  } = menuItem;
  const hasBuiltInChoices =
    servingTemperatures.length > 0 || sweetness !== "NotApplicable";
  const offer = offers[0];
  const basePrice = Number(offer?.price || 0);
  const priceCurrency = offer?.priceCurrency;
  const stock = getOfferStock(offer);
  const stockUnit = offer?.inventoryLevel?.unitText;
  const leadTimeMinutes = offer?.deliveryLeadTimeMinutes;

  const showStockLeft = isStockLeftShown(offer);
  const isDailyLimited = offer?.dailyLimit != null;
  const maxPurchaseQuantity = offer?.eligibleQuantity?.maxValue;

  const {
    addCartItem,
    cartItemsList,
    getCartItemTotalQuantity,
    updateCartItem,
  } = useCartStore((state) => state);

  const excludedAllergens = useOrderSearchStore(
    (state) => state.excludedAllergens,
  );

  const { getModifierPurchasedToday, getPurchasedToday, isMember } =
    usePurchasedToday();
  const promoInfo = getActivePromo(offer, isMember);
  const price = promoInfo?.price ?? basePrice;

  const tablet = useTablet();
  // 平板不能登入會員
  const otherPromotions = getOtherPromotions(offer, isMember).filter(
    ({ isMemberOnly }) => isMember || !isMemberOnly || !tablet,
  );
  const { data: sharedCart } = useSharedCartData({ revalidateOnMount: false });

  const format = useFormatter();

  const formatMoney = useFormatMoney();

  const { mode } = useParams<RouteParams<"mode">>();
  const apiMode = API_ORDER_MODE[mode];

  const getAvailableHoursLabel = useAvailableHoursLabel();
  const getOpeningHoursText = useOpeningHoursText();
  const isOutsideAvailableHours = useOutsideAvailableHours();
  const getServingTemperatureLabel = useServingTemperatureLabel();
  const itemAllergenStatus = getMenuItemAllergenStatus(
    menuItem,
    excludedAllergens,
    apiMode,
    isOutsideAvailableHours,
  );
  const itemAvailableHoursLabel = getAvailableHoursLabel(offer?.availableHours);

  const tCommon = useTranslations("common");
  const tDialog = useTranslations("dialog");
  const tOrder = useTranslations("order");

  const [swiper, setSwiper] = useState<SwiperClass | null>(null);

  const addToCartFormSchema = useAddToCartFormSchema(menuItem, apiMode);

  const getSoldOutLabel = (
    entry?: Pick<OrderMenuModifier, "dailyLimit" | "inventoryLevel">,
  ) =>
    entry?.dailyLimit != null && entry.inventoryLevel?.value === 0
      ? tOrder("menuItem.soldOutToday")
      : tCommon("soldOut");

  const getUnavailableLabel = (
    availability: ItemAvailability | null | undefined,
    availableModes: ApiOrderMode[],
    availableHours: string | null | undefined,
    soldOutLabel = tCommon("soldOut"),
  ) =>
    !availableModes.includes(apiMode)
      ? tOrder(`mode.${apiMode}.unavailable`)
      : isOutsideAvailableHours(availableHours)
        ? tOrder("menuItem.outsideAvailableHours")
        : availability === "SoldOut" || availability === "Discontinued"
          ? soldOutLabel
          : "";

  const soldOutLabel = getSoldOutLabel(offer);

  const options = useMemo(() => getMenuItemOptions(menuItem), [menuItem]);
  const addOnOptions = options.filter(({ comboGroupId }) => !comboGroupId);
  const itemModifiers = useMemo(() => getItemModifiers(menuItem), [menuItem]);

  const getRecommendedChoices = (
    item: OrderMenuItem | MenuItemOption["item"],
  ) =>
    Object.fromEntries(
      item.modifierGroups.flatMap((group) => {
        const recommended =
          group.minSelectionCount === 1 && group.maxSelectionCount === 1
            ? group.modifiers.find(
                (modifier) =>
                  isRecommendedModifier(modifier, item) &&
                  Number(modifier.priceAdjustment || 0) <= 0 &&
                  !getUnavailableLabel(
                    modifier.availability,
                    modifier.availableModes,
                    null,
                  ),
              )
            : undefined;

        return recommended ? [[group.id, [recommended.id]]] : [];
      }),
    );

  const initialItem = upgradedItem ?? cartItem ?? frequentItem;
  const initialAddOns = (initialItem?.addOns ?? []).filter((addOn) => {
    const option = options.find(({ key }) => key === getOptionKey(addOn));
    return (
      option &&
      (initialItem === cartItem ||
        !getUnavailableLabel(
          option.item.offers[0]?.availability,
          option.item.availableModes,
          option.item.offers[0]?.availableHours,
        ))
    );
  });
  const customizationChanged =
    !!frequentItem &&
    (frequentItem.customizationChanged ||
      initialAddOns.length !== frequentItem.addOns.length);

  const {
    control,
    handleSubmit,
    setValue,
    trigger,
    formState: { errors, isSubmitted, submitCount },
  } = useForm<AddToCartFormInput>({
    defaultValues: {
      quantity: (upgradedItem ?? cartItem)?.quantity || 1,
      servingTemperatureLevel: initialItem
        ? initialItem.servingTemperatureLevel || null
        : recommendedServingTemperatureLevel || null,
      sweetnessLevel: initialItem
        ? initialItem.sweetnessLevel || null
        : recommendedSweetnessLevel || null,
      choices: initialItem
        ? {
            ...initialItem.modifiers,
            [ADD_ON_OPTION_ID]: initialAddOns
              .filter(({ comboGroupId }) => !comboGroupId)
              .map(({ menuItemId }) => menuItemId),
          }
        : getRecommendedChoices(menuItem),
      comboChoices: Object.fromEntries(
        comboGroups.map(({ id }) => [
          id,
          initialAddOns
            .filter(({ comboGroupId }) => comboGroupId === id)
            .map(({ menuItemId }) => menuItemId),
        ]),
      ),
      addOnServingTemperatureLevels: {
        ...Object.fromEntries(
          options.map(({ item, key }) => [
            key,
            item.recommendedServingTemperatureLevel || null,
          ]),
        ),
        ...Object.fromEntries(
          initialAddOns.map((addOn) => [
            getOptionKey(addOn),
            addOn.servingTemperatureLevel,
          ]),
        ),
      },
      addOnSweetnessLevels: {
        ...Object.fromEntries(
          options.map(({ item, key }) => [
            key,
            item.recommendedSweetnessLevel || null,
          ]),
        ),
        ...Object.fromEntries(
          initialAddOns.map((addOn) => [
            getOptionKey(addOn),
            addOn.sweetnessLevel,
          ]),
        ),
      },
      addOnChoices: {
        ...Object.fromEntries(
          options.map(({ item, key }) => [key, getRecommendedChoices(item)]),
        ),
        ...Object.fromEntries(
          initialAddOns.map((addOn) => [getOptionKey(addOn), addOn.modifiers]),
        ),
      },
    },
    resolver: zodResolver(addToCartFormSchema),
    // 選項的錯誤由 focusFirstError 捲過去
    shouldFocusError: false,
  });

  const [
    servingTemperatureLevel = null,
    sweetnessLevel = null,
    choices = {},
    comboChoices = {},
    addOnServingTemperatureLevels = {},
    addOnSweetnessLevels = {},
    addOnChoices = {},
    rawQuantity = 1,
  ] = useWatch({
    control,
    name: [
      "servingTemperatureLevel",
      "sweetnessLevel",
      "choices",
      "comboChoices",
      "addOnServingTemperatureLevels",
      "addOnSweetnessLevels",
      "addOnChoices",
      "quantity",
    ],
  });

  const selectedAddOnIds = choices[ADD_ON_OPTION_ID] || [];
  const selectedOptions = getSelectedOptions(
    options,
    selectedAddOnIds,
    comboChoices,
  );

  const modifierExtraCost = getGroupsExtraCost(modifierGroups, choices, price);

  const optionsCost = selectedOptions.reduce(
    (sum, { item, key }) =>
      sum + getOptionCost(item, addOnChoices[key] || {}, isMember),
    0,
  );

  const extraCost = modifierExtraCost + optionsCost;

  const draftSelections = {
    addOns: selectedOptions.map(({ key }) => ({
      modifiers: addOnChoices[key] || {},
    })),
    modifiers: choices,
  };

  const editingItem = cartItem || null;
  const joinedSharedCart = editingItem
    ? null
    : getSharedCartInMode(sharedCart, mode);
  const getUsedQuantity = (menuItemId: string) =>
    joinedSharedCart
      ? getSharedCartItemTotalQuantity(joinedSharedCart.items, menuItemId)
      : getCartItemTotalQuantity(menuItemId, editingItem);
  const otherCartItems = joinedSharedCart
    ? joinedSharedCart.items
    : cartItemsList.filter(
        (item) => !editingItem || getItemKey(item) !== getItemKey(editingItem),
      );
  const getModifierUsedQuantity = (modifierId: string) =>
    getModifierTotalQuantity(otherCartItems, modifierId);
  const cartItemTotalQuantity = getUsedQuantity(id);
  const itemStockLeft = stock === null ? Infinity : stock;
  const purchaseLimit = getOfferPurchaseLimit(offer, getPurchasedToday(id));

  const perItemCapLeft = MAX_QUANTITY - cartItemTotalQuantity;
  const itemStockCapLeft = itemStockLeft - cartItemTotalQuantity;
  const itemLimitCapLeft = (purchaseLimit ?? Infinity) - cartItemTotalQuantity;

  const { names: limitingAddOnNames, cap: addOnCapLeft } = mergeLimits(
    getAddOnsCap(
      selectedOptions.map(({ item }) => item),
      getUsedQuantity,
      getPurchasedToday,
    ),
    getModifiersCap(
      itemModifiers,
      draftSelections,
      getModifierUsedQuantity,
      getModifierPurchasedToday,
    ),
  );

  const availableToAdd = Math.min(
    perItemCapLeft,
    itemStockCapLeft,
    itemLimitCapLeft,
    addOnCapLeft,
  );
  const minQuantity = availableToAdd > 0 ? 1 : 0;
  const clampQuantity = (value: number) =>
    Math.max(Math.min(value, availableToAdd), minQuantity);
  const quantity = clampQuantity(rawQuantity);

  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const { sendAction } = useSharedCartAction();

  const amount = Math.max(0, price + extraCost) * quantity;
  const displayPrice = formatMoney(amount, priceCurrency);
  const originalAmount =
    Math.max(
      0,
      basePrice +
        getGroupsExtraCost(modifierGroups, choices, basePrice) +
        optionsCost,
    ) * quantity;
  const isAtLimit = quantity >= availableToAdd;

  const limitingLabel = [
    ...(itemStockCapLeft === availableToAdd ? [name] : []),
    ...(addOnCapLeft === availableToAdd ? limitingAddOnNames : []),
  ].join(tCommon("delimiter"));

  const formHelperText =
    perItemCapLeft === availableToAdd
      ? tCommon("maxQuantity", { quantity: MAX_QUANTITY })
      : itemLimitCapLeft === availableToAdd &&
          itemStockCapLeft > availableToAdd &&
          addOnCapLeft > availableToAdd
        ? availableToAdd > 0
          ? tOrder("menuItem.eligibleQuantity.left", {
              quantity: availableToAdd,
            })
          : purchaseLimit === 0
            ? tOrder("menuItem.eligibleQuantity.reachedToday")
            : tOrder("menuItem.eligibleQuantity.reached")
        : availableToAdd > 0
          ? tDialog("maxStock", {
              label: limitingLabel,
              quantity: availableToAdd,
            })
          : itemStockLeft === 0
            ? soldOutLabel
            : tCommon("reachStockLimit", { label: limitingLabel });

  const setChoices = (groupId: string, next: string[]) =>
    setValue(`choices.${groupId}`, next, { shouldValidate: isSubmitted });

  const setComboChoices = (groupId: string, next: string[]) =>
    updateGallery(swiper, () =>
      setValue(`comboChoices.${groupId}`, next, {
        shouldValidate: isSubmitted,
      }),
    );

  const setAddOnChoices =
    (optionKey: string) => (groupId: string, next: string[]) =>
      setValue(`addOnChoices.${optionKey}.${groupId}`, next, {
        shouldValidate: isSubmitted,
      });

  const updateModifierSelections = (
    ruleItem: OrderMenuItem | MenuItemOption["item"],
    current: Record<string, string[]>,
    changed: Record<string, string[]>,
    level: ServingTemperatureLevel | null,
    onGroupChange: (groupId: string, next: string[]) => void,
    deselectedMessage: "modifiersDeselected" | "modifiersDeselectedByRules",
  ) => {
    const { selections, removed } = pruneModifierSelections(
      ruleItem,
      { ...current, ...changed },
      level,
    );

    updateGallery(swiper, () =>
      ruleItem.modifierGroups.forEach(({ id }) => {
        if (
          id in changed ||
          selections[id].length !== (current[id] || []).length
        )
          onGroupChange(id, selections[id]);
      }),
    );

    if (removed.length > 0)
      enqueueSnackbar(
        tOrder(`menuItem.${deselectedMessage}`, {
          names: removed
            .map(({ displayName }) => displayName)
            .join(tCommon("delimiter")),
        }),
        { variant: "info" },
      );
  };

  const handleChoicesChange = (groupId: string, next: string[]) =>
    updateModifierSelections(
      menuItem,
      choices,
      { [groupId]: next },
      servingTemperatureLevel,
      setChoices,
      "modifiersDeselectedByRules",
    );

  const handleAddOnChoicesChange =
    ({ item, key }: MenuItemOption) =>
    (groupId: string, next: string[]) =>
      updateModifierSelections(
        item,
        addOnChoices[key] || {},
        { [groupId]: next },
        addOnServingTemperatureLevels[key] || null,
        setAddOnChoices(key),
        "modifiersDeselectedByRules",
      );

  const handleServingTemperatureLevelChange = (
    next: ServingTemperatureLevel,
  ) => {
    setValue("servingTemperatureLevel", next, { shouldValidate: isSubmitted });
    updateModifierSelections(
      menuItem,
      choices,
      {},
      next,
      setChoices,
      "modifiersDeselected",
    );
    if (isSubmitted) trigger("choices");
  };

  const handleAddOnServingTemperatureLevelChange =
    ({ item, key }: MenuItemOption) =>
    (next: ServingTemperatureLevel) => {
      setValue(`addOnServingTemperatureLevels.${key}`, next, {
        shouldValidate: isSubmitted,
      });
      updateModifierSelections(
        item,
        addOnChoices[key] || {},
        {},
        next,
        setAddOnChoices(key),
        "modifiersDeselected",
      );
      if (isSubmitted) trigger(`addOnChoices.${key}`);
    };

  const handleSweetnessLevelChange = (next: SweetnessLevel) =>
    setValue("sweetnessLevel", next, { shouldValidate: isSubmitted });

  const handleAddOnSweetnessLevelChange =
    (optionKey: string) => (next: SweetnessLevel) =>
      setValue(`addOnSweetnessLevels.${optionKey}`, next, {
        shouldValidate: isSubmitted,
      });

  const newItem: CartItem = {
    addOns: selectedOptions.map(({ comboGroupId, item, key }) => ({
      ...(comboGroupId && { comboGroupId }),
      menuItemId: item.id,
      modifiers: addOnChoices[key] || {},
      servingTemperatureLevel: addOnServingTemperatureLevels[key] || null,
      // 只有可調才存客人所選；固定甜度下單時由後端帶入
      sweetnessLevel:
        item.sweetness === "Adjustable"
          ? addOnSweetnessLevels[key] || null
          : null,
    })),
    menuItemId: id,
    modifiers: Object.fromEntries(
      Object.entries(choices).filter(([key]) => key !== ADD_ON_OPTION_ID),
    ),
    quantity,
    servingTemperatureLevel,
    sweetnessLevel: sweetness === "Adjustable" ? sweetnessLevel : null,
  };

  const comboUpgrades = getComboUpgrades(
    menu,
    menuItem,
    apiMode,
    isOutsideAvailableHours,
    isMember,
  );

  const handleComboUpgrade = ({ combo, mainGroupId }: ComboUpgrade) => {
    const { addOns, quantity, ...main } = newItem;
    const comboOptionKeys = new Set(
      getMenuItemOptions(combo).map(({ key }) => key),
    );
    const removedAddOns = selectedOptions.filter(
      ({ key }) => !comboOptionKeys.has(key),
    );

    setDialog({
      content: (
        <CardDialogContent
          key={combo.id}
          cartItem={cartItem}
          isLatest={getLatestItems(menu).some(({ id }) => id === combo.id)}
          isTopSold={getTopSoldItems(menu).some(({ id }) => id === combo.id)}
          menu={menu}
          menuItem={combo}
          upgradedItem={{
            addOns: [{ ...main, comboGroupId: mainGroupId }, ...addOns],
            menuItemId: combo.id,
            modifiers: {},
            quantity,
            servingTemperatureLevel: null,
            sweetnessLevel: null,
          }}
        />
      ),
      title: combo.name,
    });

    if (removedAddOns.length > 0)
      enqueueSnackbar(
        tOrder("menuItem.comboUpgrade.addOnsRemoved", {
          names: removedAddOns
            .map(({ item }) => item.name)
            .join(tCommon("delimiter")),
        }),
        { variant: "info" },
      );
  };

  const onSubmit = handleSubmit(async () => {
    if (quantity <= 0) return;

    if (joinedSharedCart) {
      setDialog({ confirmLoading: true });

      try {
        await sendAction("POST", "items", { items: [newItem] });
        closeDialog();
        enqueueSnackbar(tOrder("sharedCart.itemAdded", { name }), {
          variant: "success",
        });
      } catch (error) {
        enqueueSnackbar(getErrorMessage(error), { variant: "error" });
      } finally {
        setDialog({ confirmLoading: false });
      }

      return;
    }

    if (cartItem) {
      updateCartItem(cartItem, newItem);
    } else {
      addCartItem(newItem);
    }

    closeDialog();
  });

  const formRef = useRef<HTMLFormElement>(null);

  // https://react-hook-form.com/docs/useform/formstate
  useEffect(() => {
    if (submitCount) focusFirstError(formRef.current);
  }, [submitCount]);

  const formatPriceAdjustment = (adjustment: number) =>
    adjustment === 0
      ? ""
      : `${adjustment > 0 ? "+" : "-"}${formatMoney(Math.abs(adjustment), priceCurrency)}`;

  const hasPriceNotes =
    !!promoInfo ||
    otherPromotions.length > 0 ||
    isDailyLimited ||
    showStockLeft ||
    maxPurchaseQuantity != null;

  const getGroupHint = ({
    minSelectionCount,
    maxSelectionCount,
  }: Pick<
    OrderMenuModifierGroup,
    "maxSelectionCount" | "minSelectionCount"
  >) => {
    const hints = [
      ...(minSelectionCount > 1
        ? [tOrder("menuItem.selectAtLeast", { count: minSelectionCount })]
        : []),
      ...(maxSelectionCount != null && maxSelectionCount !== 1
        ? [tOrder("menuItem.selectUpTo", { count: maxSelectionCount })]
        : []),
    ];

    return hints.length > 0 ? hints.join(tCommon("delimiter")) : null;
  };

  const renderServingTemperatureLevelGroup = (
    servingTemperaturesOffered: ServingTemperature[],
    recommendedLevel: ServingTemperatureLevel | null,
    value: ServingTemperatureLevel | null,
    onValueChange: (next: ServingTemperatureLevel) => void,
    error?: { message?: string },
  ) => (
    <ListRadioGroup
      compact
      error={!!error}
      helperText={error?.message}
      label={getServingTemperatureLabel(servingTemperaturesOffered)}
      onChange={(event, next) => onValueChange(next as ServingTemperatureLevel)}
      options={getServingTemperatureLevels(servingTemperaturesOffered).map(
        (level) => ({
          label: tOrder(`menuItem.servingTemperatureLevels.${level}`),
          secondary:
            level === recommendedLevel ? tOrder("menuItem.recommended") : "",
          value: level,
        }),
      )}
      required
      value={value || ""}
    />
  );

  const renderSweetnessGroup = (
    sweetnessOffered: Sweetness,
    fixedLevel: SweetnessLevel | null,
    recommendedLevel: SweetnessLevel | null,
    value: SweetnessLevel | null,
    onValueChange: (next: SweetnessLevel) => void,
    error?: { message?: string },
  ) =>
    sweetnessOffered === "Fixed" ? (
      <ListRadioGroup
        compact
        label={tOrder("menuItem.sweetness.label")}
        options={
          fixedLevel
            ? [
                {
                  label: tOrder(`menuItem.sweetnessLevels.${fixedLevel}`),
                  secondary: tOrder("menuItem.sweetness.fixed"),
                  value: fixedLevel,
                },
              ]
            : []
        }
        required
        value={fixedLevel || ""}
      />
    ) : (
      <ListRadioGroup
        compact
        error={!!error}
        helperText={error?.message}
        label={tOrder("menuItem.sweetness.label")}
        onChange={(event, next) => onValueChange(next as SweetnessLevel)}
        options={sweetnessLevelValues.map((level) => ({
          label: tOrder(`menuItem.sweetnessLevels.${level}`),
          secondary:
            level === recommendedLevel ? tOrder("menuItem.recommended") : "",
          value: level,
        }))}
        required
        value={value || ""}
      />
    );

  const getServingTemperatureOnlyLabel = (
    modifierServingTemperatures: ServingTemperature[] | null,
  ) =>
    tOrder("menuItem.servingTemperatureOnly", {
      temperature: (modifierServingTemperatures ?? [])
        .map((temperature) =>
          tOrder(`menuItem.servingTemperatures.${temperature}`),
        )
        .join(tCommon("delimiter")),
    });

  const getModifierRuleLabel = (
    modifier: OrderMenuModifier,
    ruleItem: OrderMenuItem | MenuItemOption["item"],
    selectedIds: string[],
    servingTemperatureLevel: ServingTemperatureLevel | null,
  ) => {
    const missing = getMissingRequiredModifiers(
      modifier,
      ruleItem,
      selectedIds,
    ).filter((required) =>
      allowsServingTemperatureLevel(required, servingTemperatureLevel),
    );
    const conflicting = getConflictingModifiers(
      modifier,
      ruleItem,
      selectedIds,
    );
    const joinNames = (modifiers: OrderMenuModifier[]) =>
      modifiers
        .map(({ displayName }) => displayName)
        .join(tCommon("delimiter"));

    return !allowsServingTemperatureLevel(modifier, servingTemperatureLevel)
      ? getServingTemperatureOnlyLabel(modifier.servingTemperatures)
      : !isModifierOnItem(modifier, ruleItem, servingTemperatureLevel)
        ? tOrder("menuItem.modifierNotOnItem")
        : missing.length > 0
          ? tOrder("menuItem.modifierRequires", {
              count: missing.length,
              names: joinNames(missing),
            })
          : conflicting.length > 0
            ? tOrder("menuItem.modifierExcludes", {
                names: joinNames(conflicting),
              })
            : "";
  };

  const getModifierLimitLabel = (
    modifier: OrderMenuModifier,
    selectedHere: boolean,
  ) => {
    const stock = getOfferStock(modifier);
    const purchaseLimit = getOfferPurchaseLimit(
      modifier,
      getModifierPurchasedToday(modifier.id),
    );
    const used =
      getModifierUsedQuantity(modifier.id) +
      getModifierServings(draftSelections, modifier.id) -
      (selectedHere ? 1 : 0);

    return purchaseLimit !== null && purchaseLimit <= used
      ? purchaseLimit === 0
        ? tOrder("menuItem.eligibleQuantity.reachedToday")
        : tOrder("menuItem.eligibleQuantity.reached")
      : stock !== null && stock <= used
        ? stock === 0
          ? getSoldOutLabel(modifier)
          : tCommon("reachStockLimit", { label: "" })
        : "";
  };

  const getModifierLimitNotes = (modifier: OrderMenuModifier) => {
    const { dailyLimit, eligibleQuantity, inventoryLevel } = modifier;

    return [
      ...(dailyLimit != null ? [tOrder("menuItem.dailyLimit")] : []),
      ...(isStockLeftShown(modifier)
        ? [
            tOrder(
              dailyLimit != null
                ? "menuItem.stockLeftToday"
                : "menuItem.stockLeft",
              {
                stock: [inventoryLevel?.value, inventoryLevel?.unitText]
                  .filter(Boolean)
                  .join(" "),
              },
            ),
          ]
        : []),
      ...(eligibleQuantity
        ? [
            tOrder(
              isMember
                ? "menuItem.eligibleQuantity.member"
                : "menuItem.eligibleQuantity.guest",
              { quantity: eligibleQuantity.maxValue },
            ),
          ]
        : []),
    ];
  };

  const renderModifierGroup = (
    group: OrderMenuModifierGroup,
    ruleItem: OrderMenuItem | MenuItemOption["item"],
    selections: Record<string, string[]>,
    servingTemperatureLevel: ServingTemperatureLevel | null,
    onGroupChange: (groupId: string, next: string[]) => void,
    error?: { message?: string },
  ) => {
    const {
      id: groupId,
      displayName,
      minSelectionCount,
      maxSelectionCount,
      modifiers,
    } = group;
    const selected = selections[groupId] || [];
    const helperText = error?.message || getGroupHint(group);

    const atMax =
      maxSelectionCount != null && selected.length >= maxSelectionCount;
    const isSingleChoice = minSelectionCount === 1 && maxSelectionCount === 1;
    const required =
      getRequiredSelectionCount(
        group,
        apiMode,
        ruleItem,
        servingTemperatureLevel,
      ) >= 1;
    const selectedIds = getSelectedModifierIds(ruleItem, selections);

    const options = modifiers.map((modifier) => {
      const {
        availability,
        availableModes,
        displayName,
        id,
        imageUrl,
        ownCupDiscount,
        priceAdjustment,
      } = modifier;
      const unavailableLabel =
        getUnavailableLabel(
          availability,
          availableModes,
          null,
          getSoldOutLabel(modifier),
        ) ||
        getModifierRuleLabel(
          modifier,
          ruleItem,
          selectedIds,
          servingTemperatureLevel,
        ) ||
        getModifierLimitLabel(modifier, selected.includes(id));
      const disabled = isSingleChoice
        ? !!unavailableLabel
        : !selected.includes(id) && (!!unavailableLabel || atMax);

      return {
        disabled,
        disabledReason: unavailableLabel,
        icon: imageUrl ? (
          <AddOnAvatar
            alt={displayName}
            disabled={disabled}
            src={imageUrl}
            variant="rounded"
          />
        ) : undefined,
        label: displayName,
        secondary: [
          formatPriceAdjustment(
            Number(priceAdjustment || 0) - (ownCupDiscount ?? 0),
          ),
          ...getModifierLimitNotes(modifier),
          isRecommendedModifier(modifier, ruleItem)
            ? tOrder("menuItem.recommended")
            : "",
        ]
          .filter(Boolean)
          .join(tCommon("delimiter")),
        value: id,
      };
    });

    const compact = options.every(({ icon }) => !icon);

    return isSingleChoice ? (
      <ListRadioGroup
        key={groupId}
        compact={compact}
        error={!!error}
        helperText={helperText}
        label={displayName}
        onChange={(event, next) => onGroupChange(groupId, [next])}
        options={options}
        required={required}
        value={selected[0] || ""}
      />
    ) : (
      <ListCheckboxGroup
        key={groupId}
        compact={compact}
        error={!!error}
        helperText={helperText}
        label={displayName}
        onChange={(event, next) => onGroupChange(groupId, next)}
        options={options}
        required={required}
        value={selected}
      />
    );
  };

  const toListOption = (
    option: MenuItemOption,
    selected: string[],
    { atMax = false, isSingleChoice = false } = {},
  ) => {
    const { item, key } = option;
    const {
      availableModes,
      id,
      imageUrl,
      modifierGroups,
      name,
      offers,
      servingTemperatures,
      recommendedServingTemperatureLevel,
      sweetness,
      fixedSweetnessLevel,
      recommendedSweetnessLevel,
    } = item;
    const hasBuiltInChoices =
      servingTemperatures.length > 0 || sweetness !== "NotApplicable";
    const allergenStatus = getChoiceAllergenStatus(item, excludedAllergens);
    const checked = selected.includes(id);
    const { cap } = getAddOnsCap(
      [
        item,
        ...selectedOptions.flatMap((other) =>
          other.key !== key && other.item.id === id ? [other.item] : [],
        ),
      ],
      getUsedQuantity,
      getPurchasedToday,
    );
    const outOfStockInCart = !checked && cap <= 0;
    const unavailableLabel =
      getUnavailableLabel(
        offers[0]?.availability,
        availableModes,
        offers[0]?.availableHours,
      ) ||
      (hasUnsatisfiableModifierGroup(modifierGroups, apiMode)
        ? tCommon("soldOut")
        : "") ||
      (outOfStockInCart ? tCommon("reachStockLimit", { label: "" }) : "");
    const disabled = isSingleChoice
      ? !!unavailableLabel
      : !checked && (!!unavailableLabel || atMax);

    return {
      children: (hasBuiltInChoices || modifierGroups.length > 0) && (
        <Collapse in={checked} timeout="auto" unmountOnExit>
          <AddOnOptionsStack>
            {servingTemperatures.length > 0 &&
              renderServingTemperatureLevelGroup(
                servingTemperatures,
                recommendedServingTemperatureLevel || null,
                addOnServingTemperatureLevels[key] || null,
                handleAddOnServingTemperatureLevelChange(option),
                errors.addOnServingTemperatureLevels?.[key],
              )}
            {sweetness !== "NotApplicable" && (
              <>
                {servingTemperatures.length > 0 && (
                  <Divider flexItem variant="inset" />
                )}
                {renderSweetnessGroup(
                  sweetness,
                  fixedSweetnessLevel || null,
                  recommendedSweetnessLevel || null,
                  addOnSweetnessLevels[key] || null,
                  handleAddOnSweetnessLevelChange(key),
                  errors.addOnSweetnessLevels?.[key],
                )}
              </>
            )}
            {modifierGroups.map((group, index) => (
              <Fragment key={group.id}>
                {(index > 0 || hasBuiltInChoices) && (
                  <Divider flexItem variant="inset" />
                )}
                {renderModifierGroup(
                  group,
                  item,
                  addOnChoices[key] || {},
                  addOnServingTemperatureLevels[key] || null,
                  handleAddOnChoicesChange(option),
                  errors.addOnChoices?.[key]?.[group.id],
                )}
              </Fragment>
            ))}
          </AddOnOptionsStack>
        </Collapse>
      ),
      disabled,
      disabledReason: unavailableLabel,
      icon: imageUrl ? (
        <AddOnAvatar
          alt={name}
          disabled={disabled}
          src={imageUrl}
          variant="rounded"
        />
      ) : undefined,
      label: name,
      secondary: [
        formatPriceAdjustment(getOptionPrice(item, isMember)),
        getAvailableHoursLabel(offers[0]?.availableHours),
        allergenStatus &&
          tOrder(
            `mode.storeSlug.tableNumber.allergenFilter.${ALLERGEN_STATUS_LABELS[allergenStatus]}`,
          ),
      ]
        .filter(Boolean)
        .join(tCommon("delimiter")),
      value: id,
    };
  };

  const renderComboGroup = (group: OrderMenuComboGroup) => {
    const {
      displayName,
      id: groupId,
      maxSelectionCount,
      minSelectionCount,
    } = group;
    const selected = comboChoices[groupId] || [];
    const error = errors.comboChoices?.[groupId];
    const isSingleChoice = minSelectionCount === 1 && maxSelectionCount === 1;
    const groupProps = {
      error: !!error,
      helperText: error?.message || getGroupHint(group),
      label: displayName,
      options: options
        .filter(({ comboGroupId }) => comboGroupId === groupId)
        .map((option) =>
          toListOption(option, selected, {
            atMax: selected.length >= maxSelectionCount,
            isSingleChoice,
          }),
        ),
      required: minSelectionCount >= 1,
    };

    return isSingleChoice ? (
      <ListRadioGroup
        {...groupProps}
        onChange={(event, next) => setComboChoices(groupId, [next])}
        value={selected[0] || ""}
      />
    ) : (
      <ListCheckboxGroup
        {...groupProps}
        onChange={(event, next) => setComboChoices(groupId, next)}
        value={selected}
      />
    );
  };

  const itemLabels = getSelectedLabels(menuItem, choices);
  const allergenNotice =
    itemAllergenStatus === "contains"
      ? "contains"
      : itemAllergenStatus === "unconfirmed" && itemLabels.complete
        ? "unconfirmedItem"
        : null;

  return (
    <FormBox id="add-to-cart-form" onSubmit={onSubmit} ref={formRef}>
      <MediaGallery
        media={getGalleryMedia(
          menuItem,
          choices,
          selectedOptions,
          addOnChoices,
        )}
        onSwiper={setSwiper}
        swiper={swiper}
      />
      <MenuItemIcons
        isLatest={isLatest}
        isTopSold={isTopSold}
        menuItem={menuItem}
      />
      {description && (
        <WrapTypography color="textSecondary" variant="body2">
          {description}
        </WrapTypography>
      )}
      {suitableForDiet && suitableForDiet.length > 0 && (
        <DietStack direction="row">
          {suitableForDiet.map((diet) => (
            <Chip
              key={diet}
              label={tOrder(`menuItem.diet.${diet}`)}
              size="small"
            />
          ))}
        </DietStack>
      )}
      {allergenNotice && (
        <Typography color="warning" variant="body2">
          {tOrder(
            `mode.storeSlug.tableNumber.allergenFilter.${allergenNotice}`,
          )}
        </Typography>
      )}
      <MenuItemLabels
        item={menuItem}
        labels={itemLabels}
        title={comboGroups.length > 0 ? name : undefined}
      />
      {!excludedAllergens.length &&
        comboGroups.some(
          ({ id, minSelectionCount }) =>
            (comboChoices[id]?.length ?? 0) < minSelectionCount,
        ) && (
          <Typography color="warning" variant="body2">
            {tOrder("menuItem.labels.comboUnselected")}
          </Typography>
        )}
      {selectedOptions.map(({ item, key }) => (
        <MenuItemLabels
          item={item}
          key={key}
          labels={getSelectedLabels(item, addOnChoices[key] || {})}
          title={item.name}
        />
      ))}
      {nutrition?.calories && !drinkFacts.length && (
        <Typography color="textSecondary" variant="caption">
          {tOrder("menuItem.calories", { value: nutrition.calories })}
        </Typography>
      )}
      {itemAvailableHoursLabel && (
        <MetaStack direction="row">
          <EventAvailable color="disabled" fontSize="small" />
          <Typography color="textSecondary" variant="caption">
            {itemAvailableHoursLabel}
          </Typography>
        </MetaStack>
      )}
      {leadTimeMinutes != null && (
        <MetaStack direction="row">
          <AccessTime color="disabled" fontSize="small" />
          <Typography color="textSecondary" variant="caption">
            {tOrder("menuItem.preparationTime", { value: leadTimeMinutes })}
          </Typography>
        </MetaStack>
      )}
      {customizationChanged && (
        <Alert severity="info">{tOrder("menuItem.customizationChanged")}</Alert>
      )}
      {comboUpgrades.length > 0 && (
        <ComboUpgradeList
          onSelect={handleComboUpgrade}
          upgrades={comboUpgrades}
        />
      )}
      <Divider flexItem />
      {servingTemperatures.length > 0 &&
        renderServingTemperatureLevelGroup(
          servingTemperatures,
          recommendedServingTemperatureLevel || null,
          servingTemperatureLevel,
          handleServingTemperatureLevelChange,
          errors.servingTemperatureLevel,
        )}
      {sweetness !== "NotApplicable" && (
        <>
          {servingTemperatures.length > 0 && (
            <Divider flexItem variant="inset" />
          )}
          {renderSweetnessGroup(
            sweetness,
            fixedSweetnessLevel || null,
            recommendedSweetnessLevel || null,
            sweetnessLevel,
            handleSweetnessLevelChange,
            errors.sweetnessLevel,
          )}
        </>
      )}
      {modifierGroups.map((group, index) => (
        <Fragment key={group.id}>
          {(index > 0 || hasBuiltInChoices) && (
            <Divider flexItem variant="inset" />
          )}
          {renderModifierGroup(
            group,
            menuItem,
            choices,
            servingTemperatureLevel,
            handleChoicesChange,
            errors.choices?.[group.id],
          )}
        </Fragment>
      ))}
      {comboGroups.map((group, index) => (
        <Fragment key={group.id}>
          {(index > 0 || hasBuiltInChoices || modifierGroups.length > 0) && (
            <Divider flexItem variant="inset" />
          )}
          {renderComboGroup(group)}
        </Fragment>
      ))}
      {(hasBuiltInChoices ||
        modifierGroups.length > 0 ||
        comboGroups.length > 0) &&
        addOnOptions.length > 0 && <Divider flexItem variant="inset" />}
      {addOnOptions.length > 0 && (
        <ListCheckboxGroup
          error={!!errors.choices?.[ADD_ON_OPTION_ID]}
          helperText={errors.choices?.[ADD_ON_OPTION_ID]?.message}
          label={tOrder("menuItem.addOn")}
          onChange={(event, next) =>
            updateGallery(swiper, () =>
              setValue(`choices.${ADD_ON_OPTION_ID}`, next),
            )
          }
          options={addOnOptions.map((option) =>
            toListOption(option, selectedAddOnIds),
          )}
          value={selectedAddOnIds}
        />
      )}
      {(hasBuiltInChoices || modifierGroups.length > 0 || options.length > 0) &&
        hasPriceNotes && <Divider flexItem />}
      {hasPriceNotes && (
        <Stack>
          {promoInfo && (
            <Typography color="error" variant="caption">
              {[
                promoInfo.name,
                promoInfo.availableHours &&
                  getOpeningHoursText(promoInfo.availableHours),
              ]
                .filter(Boolean)
                .join(tCommon("middleDot"))}
            </Typography>
          )}
          {promoInfo?.validThrough && (
            <Typography color="error" variant="caption">
              {tOrder("menuItem.promoUntil", {
                date: format.dateTime(promoInfo.validThrough, "monthDay", {
                  timeZone: STORE_TIMEZONE,
                }),
              })}
            </Typography>
          )}
          {otherPromotions.map((promotion) => (
            <Typography
              color="textSecondary"
              key={promotion.id}
              variant="caption"
            >
              {[
                tOrder("menuItem.promotion.price", {
                  name: promotion.name,
                  price: formatMoney(Number(promotion.price), priceCurrency),
                }),
                promotion.availableHours &&
                  getOpeningHoursText(promotion.availableHours),
                promotion.validFrom &&
                  new Date(promotion.validFrom) > new Date() &&
                  tOrder("menuItem.promotion.startsAt", {
                    date: format.dateTime(
                      new Date(promotion.validFrom),
                      "monthDay",
                      { timeZone: STORE_TIMEZONE },
                    ),
                  }),
                promotion.isMemberOnly &&
                  !isMember &&
                  tOrder("menuItem.promotion.signIn"),
              ]
                .filter(Boolean)
                .join(tCommon("middleDot"))}
            </Typography>
          ))}
          {isDailyLimited && (
            <Typography color="textSecondary" variant="caption">
              {tOrder("menuItem.dailyLimit")}
            </Typography>
          )}
          {showStockLeft && (
            <Typography color="textSecondary" variant="caption">
              {tOrder(
                isDailyLimited
                  ? "menuItem.stockLeftToday"
                  : "menuItem.stockLeft",
                { stock: [stock, stockUnit].filter(Boolean).join(" ") },
              )}
            </Typography>
          )}
          {maxPurchaseQuantity != null && (
            <Typography color="textSecondary" variant="caption">
              {purchaseLimit === 0
                ? tOrder("menuItem.eligibleQuantity.reachedToday")
                : tOrder(
                    isMember
                      ? "menuItem.eligibleQuantity.member"
                      : "menuItem.eligibleQuantity.guest",
                    { quantity: maxPurchaseQuantity },
                  )}
            </Typography>
          )}
        </Stack>
      )}
      <FooterStack direction="row">
        <PriceStack direction="column">
          {promoInfo && (
            <OriginalPriceTypography
              color="textDisabled"
              isPromo
              variant="caption"
            >
              {formatMoney(originalAmount, priceCurrency)}
            </OriginalPriceTypography>
          )}
          <PriceTypography
            color={promoInfo ? "error" : "primary"}
            component="span"
            variant="h6"
          >
            {displayPrice}
          </PriceTypography>
        </PriceStack>
        <StyledNumberSpinner
          disabled={!quantity}
          error={isAtLimit}
          format={{ maximumFractionDigits: 0 }}
          fullWidth
          helperText={isAtLimit ? formHelperText : undefined}
          max={availableToAdd}
          min={minQuantity}
          onValueChange={(value) =>
            setValue("quantity", Math.round(value ?? 0) || minQuantity)
          }
          value={quantity}
        />
      </FooterStack>
    </FormBox>
  );
};

export default CardDialogContent;
