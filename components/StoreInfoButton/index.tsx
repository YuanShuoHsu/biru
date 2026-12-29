"use client";

import { useTranslations } from "next-intl";

import LocationDetails from "@/components/LocationDetails";

import { Storefront } from "@mui/icons-material";
import { Button, Stack } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { OrganizationResponse } from "@/types/organizations";

const DetailsStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

interface StoreInfoButtonProps {
  organization: OrganizationResponse;
}

const StoreInfoButton = ({ organization }: StoreInfoButtonProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const tDialog = useTranslations("dialog");
  const tOrder = useTranslations("order");

  const handleClick = () =>
    setDialog({
      cancelText: tDialog("close"),
      content: (
        <DetailsStack>
          <LocationDetails organization={organization} showMap={false} />
        </DetailsStack>
      ),
      open: true,
      showConfirm: false,
      title: organization.name,
    });

  return (
    <Button
      onClick={handleClick}
      size="small"
      startIcon={<Storefront />}
      variant="outlined"
    >
      {tOrder("storeInfo")}
    </Button>
  );
};

export default StoreInfoButton;
