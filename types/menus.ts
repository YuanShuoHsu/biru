import type { components } from "@/types/api";

export type OrderMenu = components["schemas"]["OrderMenuResponseDto"];
export type OrderMenuSection =
  components["schemas"]["OrderMenuSectionResponseDto"];
export type OrderMenuItem = components["schemas"]["OrderMenuItemResponseDto"];
export type OrderMenuOffer = components["schemas"]["OrderMenuOfferResponseDto"];
export type OrderMenuPromotion =
  components["schemas"]["OrderMenuPromotionResponseDto"];
export type OrderMenuAddOn = components["schemas"]["OrderMenuAddOnResponseDto"];
export type OrderMenuAddOnItem =
  components["schemas"]["OrderMenuAddOnItemResponseDto"];
export type OrderMenuComboGroup =
  components["schemas"]["OrderMenuComboGroupResponseDto"];
export type OrderMenuComboChoice =
  components["schemas"]["OrderMenuComboChoiceResponseDto"];
export type OrderMenuModifierGroup =
  components["schemas"]["OrderMenuModifierGroupResponseDto"];
export type OrderMenuModifier =
  components["schemas"]["OrderMenuModifierResponseDto"];

export type ItemAvailability = components["schemas"]["ItemAvailability"];
export type RestrictedDiet = NonNullable<
  OrderMenuItem["suitableForDiet"]
>[number];
export type ServingTemperature = components["schemas"]["ServingTemperature"];
export type ServingTemperatureLevel =
  components["schemas"]["ServingTemperatureLevel"];
export type Sweetness = components["schemas"]["Sweetness"];
export type SweetnessLevel = components["schemas"]["SweetnessLevel"];
export type SpiceLevel = components["schemas"]["SpiceLevel"];
export type CaffeineLevel = components["schemas"]["CaffeineLevel"];
export type MenuLabels = components["schemas"]["MenuLabelsDto"];
export type Allergen = components["schemas"]["Allergen"];
export type VegetarianCategory = NonNullable<MenuLabels["vegetarianCategory"]>;
