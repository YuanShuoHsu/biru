import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";

import { Chip, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import { LEGAL_LABEL_LANGUAGE, LEGAL_LABEL_TEXT } from "@/constants/menuLabels";

import type { MenuLabels } from "@/types/menus";

const ANIMALS = ["pork", "beef"] as const;

const LabelsStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(0.5),
}));

const CategoryChip = styled(Chip)({
  alignSelf: "flex-start",
});

interface MenuItemLabelsProps {
  labels: MenuLabels;
  title?: string;
}

const MenuItemLabels = ({ labels, title }: MenuItemLabelsProps) => {
  const format = useFormatter();

  const locale = useLocale();

  const tCommon = useTranslations("common");
  const tOrder = useTranslations("order");

  const regionNames = useMemo(
    () => ({
      legal: new Intl.DisplayNames([LEGAL_LABEL_LANGUAGE], { type: "region" }),
      local: new Intl.DisplayNames([locale], { type: "region" }),
    }),
    [locale],
  );

  const withLegalText = (text: string, legalText: string) =>
    locale === LEGAL_LABEL_LANGUAGE
      ? text
      : `${text}${tCommon("parenthesisOpen")}${legalText}${tCommon("parenthesisClose")}`;

  if (!labels.derivable)
    return (
      <Typography color="textSecondary" variant="caption">
        {title
          ? `${title}${tCommon("colon")}${tOrder("menuItem.labels.underivable")}`
          : tOrder("menuItem.labels.underivable")}
      </Typography>
    );

  const {
    allergens,
    animalOrigins,
    complete,
    geneticallyModified,
    vegetarianCategory,
  } = labels;

  const lines = [
    ...ANIMALS.flatMap((animal) => {
      const codes = animalOrigins[animal];
      if (!codes?.length) return [];

      return withLegalText(
        `${tOrder(`menuItem.labels.origins.${animal}`)}${tCommon("colon")}${format.list(
          codes.map((code) => regionNames.local.of(code) ?? code),
          "enumeration",
        )}`,
        `${LEGAL_LABEL_TEXT[animal]}：${codes
          .map((code) => regionNames.legal.of(code) ?? code)
          .join("、")}`,
      );
    }),
    ...(geneticallyModified
      ? [
          withLegalText(
            tOrder("menuItem.labels.geneticallyModified"),
            LEGAL_LABEL_TEXT.geneticallyModified,
          ),
        ]
      : []),
    ...(allergens.length
      ? [
          `${tOrder("menuItem.labels.allergens.label")}${tCommon("colon")}${format.list(
            allergens.map((allergen) =>
              tOrder(`menuItem.labels.allergens.options.${allergen}`),
            ),
            "enumeration",
          )}`,
        ]
      : []),
  ];

  if (complete && !lines.length && !vegetarianCategory) return null;

  return (
    <LabelsStack>
      {title && (
        <Typography variant="subtitle2" component="p">
          {title}
        </Typography>
      )}
      {lines.map((line) => (
        <Typography key={line} variant="body2">
          {line}
        </Typography>
      ))}
      {vegetarianCategory && (
        <CategoryChip
          color="success"
          label={tOrder(
            `menuItem.labels.vegetarianCategory.${vegetarianCategory}`,
          )}
          size="small"
          variant="outlined"
        />
      )}
      {!complete && (
        <Typography color="warning" variant="body2">
          {tOrder("menuItem.labels.incomplete")}
        </Typography>
      )}
    </LabelsStack>
  );
};

export default MenuItemLabels;
