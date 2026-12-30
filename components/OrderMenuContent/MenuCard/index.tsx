"use client";

import { useTranslations } from "next-intl";

import DiningRulesCard from "@/components/DiningRulesCard";
import DiningRulesContent from "@/components/DiningRulesCard/DiningRulesContent";

import { useDialogStore } from "@/providers/dialog-store-provider";
import { useMenuStore } from "@/providers/menu-store-provider";

const MenuCard = () => {
  const { setDialog } = useDialogStore((state) => state);
  const { menu } = useMenuStore((state) => state);

  const tOrder = useTranslations("order");

  if (!menu?.description) return null;

  const { description, name } = menu;

  const handleReadAll = () =>
    setDialog({
      content: <DiningRulesContent description={description} />,
      open: true,
      scroll: "paper",
      showConfirm: false,
      title: name,
    });

  return (
    <DiningRulesCard
      description={description}
      name={name}
      readAllProps={{
        "aria-haspopup": "dialog",
        children: tOrder("diningRules.expand"),
        onClick: handleReadAll,
      }}
    />
  );
};

export default MenuCard;
