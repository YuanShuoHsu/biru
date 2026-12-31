"use client";

import { useTranslations } from "next-intl";

import LocationDetails from "@/components/LocationDetails";

import { InfoOutlined } from "@mui/icons-material";
import { IconButton, Stack, Tooltip } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { OrganizationResponse } from "@/types/organizations";

const DetailsStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

const StyledIconButton = styled(IconButton)(({ theme }) => ({
  width: theme.spacing(5),
  height: theme.spacing(5),
  border: `1px solid rgba(${theme.vars.palette.primary.mainChannel} / 0.5)`,
  borderRadius: theme.shape.borderRadius,
  backgroundColor: theme.vars.palette.background.paper,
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
    <Tooltip title={tOrder("storeInfo")}>
      <StyledIconButton color="primary" onClick={handleClick}>
        <InfoOutlined />
      </StyledIconButton>
    </Tooltip>
  );
};

export default StoreInfoButton;
