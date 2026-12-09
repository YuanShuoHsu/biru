import { useLocale, useTranslations } from "next-intl";
import * as z from "zod";

import { useServingTemperatureLabel } from "@/hooks/useServingTemperatureLabel";

import {
  servingTemperatureLevelValues,
  sweetnessLevelValues,
} from "@/types/api";
import type {
  OrderMenuItem,
  OrderMenuModifierGroup,
  ServingTemperature,
  ServingTemperatureLevel,
  Sweetness,
  SweetnessLevel,
} from "@/types/menus";
import type { ApiOrderMode } from "@/types/orderMode";

import {
  ADD_ON_OPTION_ID,
  getAddOnItems,
  getRequiredSelectionCount,
} from "@/utils/menus";

export const useAddToCartFormSchema = (
  menuItem: OrderMenuItem,
  mode: ApiOrderMode,
) => {
  const locale = useLocale();
  const tOrder = useTranslations("order");
  const tValidation = useTranslations("validation");

  const getServingTemperatureLabel = useServingTemperatureLabel();

  const getGroupMessage = (
    group: OrderMenuModifierGroup,
    item: Pick<OrderMenuItem, "excludedModifierIds" | "modifierGroups">,
    selected: string[],
    servingTemperatureLevel: ServingTemperatureLevel | null,
  ) => {
    const requiredCount = getRequiredSelectionCount(
      group,
      mode,
      item,
      servingTemperatureLevel,
    );

    return selected.length < requiredCount
      ? tOrder("menuItem.selectAtLeast", { count: requiredCount })
      : group.maxSelectionCount != null &&
          selected.length > group.maxSelectionCount
        ? tOrder("menuItem.selectUpTo", { count: group.maxSelectionCount })
        : null;
  };

  const servingTemperatureLevelSchema = z
    .enum(servingTemperatureLevelValues)
    .nullable();

  const sweetnessLevelSchema = z.enum(sweetnessLevelValues).nullable();

  return z
    .object({
      quantity: z.number(),
      servingTemperatureLevel: servingTemperatureLevelSchema,
      sweetnessLevel: sweetnessLevelSchema,
      choices: z.record(z.string(), z.array(z.string())),
      addOnServingTemperatureLevels: z.record(
        z.string(),
        servingTemperatureLevelSchema,
      ),
      addOnSweetnessLevels: z.record(z.string(), sweetnessLevelSchema),
      addOnChoices: z.record(
        z.string(),
        z.record(z.string(), z.array(z.string())),
      ),
    })
    .superRefine(
      (
        {
          servingTemperatureLevel,
          sweetnessLevel,
          choices,
          addOnServingTemperatureLevels,
          addOnSweetnessLevels,
          addOnChoices,
        },
        ctx,
      ) => {
        const validateServingTemperatureLevel = (
          servingTemperatures: ServingTemperature[],
          value: ServingTemperatureLevel | null,
          path: (string | number)[],
        ) => {
          if (servingTemperatures.length > 0 && !value)
            ctx.addIssue({
              code: "custom",
              message: tValidation("servingTemperatureLevel.notSelected", {
                label:
                  getServingTemperatureLabel(
                    servingTemperatures,
                  ).toLocaleLowerCase(locale),
              }),
              path,
            });
        };

        const validateSweetnessLevel = (
          sweetness: Sweetness,
          value: SweetnessLevel | null,
          path: (string | number)[],
        ) => {
          if (sweetness === "Adjustable" && !value)
            ctx.addIssue({
              code: "custom",
              message: tValidation("sweetnessLevel.notSelected"),
              path,
            });
        };

        validateServingTemperatureLevel(
          menuItem.servingTemperatures,
          servingTemperatureLevel,
          ["servingTemperatureLevel"],
        );

        validateSweetnessLevel(menuItem.sweetness, sweetnessLevel, [
          "sweetnessLevel",
        ]);

        menuItem.modifierGroups.forEach((group) => {
          const message = getGroupMessage(
            group,
            menuItem,
            choices[group.id] ?? [],
            servingTemperatureLevel,
          );

          if (message)
            ctx.addIssue({
              code: "custom",
              message,
              path: ["choices", group.id],
            });
        });

        const selectedAddOnIds = choices[ADD_ON_OPTION_ID] ?? [];

        getAddOnItems(menuItem)
          .filter(({ id }) => selectedAddOnIds.includes(id))
          .forEach(
            ({
              excludedModifierIds,
              id: addOnId,
              modifierGroups,
              servingTemperatures,
              sweetness,
            }) => {
              validateServingTemperatureLevel(
                servingTemperatures,
                addOnServingTemperatureLevels[addOnId] || null,
                ["addOnServingTemperatureLevels", addOnId],
              );

              validateSweetnessLevel(
                sweetness,
                addOnSweetnessLevels[addOnId] || null,
                ["addOnSweetnessLevels", addOnId],
              );

              modifierGroups.forEach((group) => {
                const message = getGroupMessage(
                  group,
                  { excludedModifierIds, modifierGroups },
                  addOnChoices[addOnId]?.[group.id] ?? [],
                  addOnServingTemperatureLevels[addOnId] || null,
                );

                if (message)
                  ctx.addIssue({
                    code: "custom",
                    message,
                    path: ["addOnChoices", addOnId, group.id],
                  });
              });
            },
          );
      },
    );
};

export type AddToCartFormInput = z.input<
  ReturnType<typeof useAddToCartFormSchema>
>;
