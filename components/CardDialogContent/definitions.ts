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
  getMenuItemOptions,
  getRequiredSelectionCount,
  getSelectedOptions,
} from "@/utils/menus";

export const useAddToCartFormSchema = (
  menuItem: OrderMenuItem,
  mode: ApiOrderMode,
) => {
  const locale = useLocale();
  const tOrder = useTranslations("order");
  const tValidation = useTranslations("validation");

  const getServingTemperatureLabel = useServingTemperatureLabel();

  const getCountMessage = (
    count: number,
    minSelectionCount: number,
    maxSelectionCount: number | null | undefined,
  ) =>
    count < minSelectionCount
      ? tOrder("menuItem.selectAtLeast", { count: minSelectionCount })
      : maxSelectionCount != null && count > maxSelectionCount
        ? tOrder("menuItem.selectUpTo", { count: maxSelectionCount })
        : null;

  const getGroupMessage = (
    group: OrderMenuModifierGroup,
    item: Pick<OrderMenuItem, "excludedModifierIds" | "modifierGroups">,
    selected: string[],
    servingTemperatureLevel: ServingTemperatureLevel | null,
  ) =>
    getCountMessage(
      selected.length,
      getRequiredSelectionCount(group, mode, item, servingTemperatureLevel),
      group.maxSelectionCount,
    );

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
      comboChoices: z.record(z.string(), z.array(z.string())),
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
          comboChoices,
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

        menuItem.comboGroups.forEach(
          ({ id, maxSelectionCount, minSelectionCount }) => {
            const message = getCountMessage(
              comboChoices[id]?.length ?? 0,
              minSelectionCount,
              maxSelectionCount,
            );

            if (message)
              ctx.addIssue({
                code: "custom",
                message,
                path: ["comboChoices", id],
              });
          },
        );

        getSelectedOptions(
          getMenuItemOptions(menuItem),
          choices[ADD_ON_OPTION_ID],
          comboChoices,
        ).forEach(
          ({
            item: {
              excludedModifierIds,
              modifierGroups,
              servingTemperatures,
              sweetness,
            },
            key,
          }) => {
            validateServingTemperatureLevel(
              servingTemperatures,
              addOnServingTemperatureLevels[key] || null,
              ["addOnServingTemperatureLevels", key],
            );

            validateSweetnessLevel(
              sweetness,
              addOnSweetnessLevels[key] || null,
              ["addOnSweetnessLevels", key],
            );

            modifierGroups.forEach((group) => {
              const message = getGroupMessage(
                group,
                { excludedModifierIds, modifierGroups },
                addOnChoices[key]?.[group.id] ?? [],
                addOnServingTemperatureLevels[key] || null,
              );

              if (message)
                ctx.addIssue({
                  code: "custom",
                  message,
                  path: ["addOnChoices", key, group.id],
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
