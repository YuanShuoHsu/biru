import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";

import CaffeineIcon from "@/components/CaffeineIcon";

import { ExpandMore } from "@mui/icons-material";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Chip,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import {
  GRAMS_PER_SUGAR_CUBE,
  LEGAL_LABEL_LANGUAGE,
  LEGAL_LABEL_TEXT,
  LEGAL_LABEL_UNIT,
} from "@/constants/menuLabels";

import type { MenuLabels, OrderMenuItem } from "@/types/menus";

const ANIMALS = ["pork", "beef"] as const;
const DRINK_FACTS = ["sugarMaxG", "caloriesMaxKcal", "caffeineMaxMg"] as const;
const DRINK_INGREDIENTS = ["tea", "coffee"] as const;

const LabelsStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(0.5),
}));

const CategoryChip = styled(Chip)({
  alignSelf: "flex-start",
});

const FactStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(0.5),
}));

const FactsAccordion = styled(Accordion)({
  backgroundColor: "transparent",
  backgroundImage: "none",

  "&::before": {
    display: "none",
  },
});

const FactsAccordionSummary = styled(AccordionSummary)(({ theme }) => ({
  minHeight: 0,
  padding: 0,

  "& .MuiAccordionSummary-content": {
    marginBlock: theme.spacing(0.5),
  },
}));

const FactsAccordionDetails = styled(AccordionDetails)({
  padding: 0,
});

interface MenuItemLabelsProps {
  hideNotice?: boolean;
  item: Pick<OrderMenuItem, "drinkFacts" | "ingredientOrigins">;
  labels: MenuLabels;
  title?: string;
}

const MenuItemLabels = ({
  hideNotice = false,
  item,
  labels,
  title,
}: MenuItemLabelsProps) => {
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

  const originsLine = (
    ingredient: (typeof ANIMALS | typeof DRINK_INGREDIENTS)[number],
    codes: string[],
  ) =>
    withLegalText(
      `${tOrder(`menuItem.labels.origins.${ingredient}`)}${tCommon("colon")}${format.list(
        codes.map((code) => regionNames.local.of(code) ?? code),
        "enumeration",
      )}`,
      `${LEGAL_LABEL_TEXT[ingredient]}：${codes
        .map((code) => regionNames.legal.of(code) ?? code)
        .join("、")}`,
    );

  const drinkFacts = item.drinkFacts.flatMap(
    ({ caffeineLevel, cupSize, ...values }) => {
      const facts = DRINK_FACTS.flatMap((key) => {
        const value = values[key];
        // 不含咖啡因的飲品沒有咖啡因標示
        if (value === null || (key === "caffeineMaxMg" && value === 0))
          return [];

        return [
          {
            key,
            line: withLegalText(
              tOrder(`menuItem.labels.drinkFacts.${key}`, {
                cubes: value / GRAMS_PER_SUGAR_CUBE,
                value,
              }),
              `${LEGAL_LABEL_TEXT[key]} ${value} ${LEGAL_LABEL_UNIT[key]}`,
            ),
          },
        ];
      });

      return facts.length ? [{ caffeineLevel, cupSize, facts }] : [];
    },
  );
  const drinkOrigins = DRINK_INGREDIENTS.flatMap((ingredient) => {
    const codes = item.ingredientOrigins?.[ingredient];

    return codes?.length ? [originsLine(ingredient, codes)] : [];
  });
  const hasDrinkLabels = drinkFacts.length > 0 || drinkOrigins.length > 0;
  const titleLabel = title && (
    <Typography variant="subtitle2" component="p">
      {title}
    </Typography>
  );
  const drinkLabels = (
    <>
      {drinkFacts.length > 0 && (
        <FactsAccordion disableGutters elevation={0}>
          <FactsAccordionSummary expandIcon={<ExpandMore />}>
            <Typography variant="body2">
              {tOrder("menuItem.labels.drinkFacts.label")}
            </Typography>
          </FactsAccordionSummary>
          <FactsAccordionDetails>
            {drinkFacts.map(({ caffeineLevel, cupSize, facts }) => (
              <Stack key={cupSize}>
                <Typography variant="subtitle2" component="p">
                  {tOrder(`menuItem.labels.cupSizes.${cupSize}`)}
                </Typography>
                {facts.map(({ key, line }) => (
                  <FactStack direction="row" key={key}>
                    <Typography variant="body2">{line}</Typography>
                    {key === "caffeineMaxMg" && caffeineLevel && (
                      <CaffeineIcon level={caffeineLevel} />
                    )}
                  </FactStack>
                ))}
              </Stack>
            ))}
          </FactsAccordionDetails>
        </FactsAccordion>
      )}
      {drinkOrigins.map((line) => (
        <Typography key={line} variant="body2">
          {line}
        </Typography>
      ))}
    </>
  );

  if (!labels.derivable && hasDrinkLabels)
    return (
      <LabelsStack>
        {titleLabel}
        {drinkLabels}
        {!hideNotice && (
          <Typography color="textSecondary" variant="caption">
            {tOrder("menuItem.labels.underivableIngredients")}
          </Typography>
        )}
      </LabelsStack>
    );

  if (!labels.derivable)
    return hideNotice ? null : (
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

      return codes?.length ? [originsLine(animal, codes)] : [];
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

  if (
    (complete || hideNotice) &&
    !hasDrinkLabels &&
    !lines.length &&
    !vegetarianCategory
  )
    return null;

  return (
    <LabelsStack>
      {titleLabel}
      {drinkLabels}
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
      {!complete && !hideNotice && (
        <Typography color="warning" variant="body2">
          {tOrder("menuItem.labels.incomplete")}
        </Typography>
      )}
    </LabelsStack>
  );
};

export default MenuItemLabels;
