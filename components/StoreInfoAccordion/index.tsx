"use client";

import { useTranslations } from "next-intl";

import CustomizedAccordions from "@/components/CustomizedAccordions";
import LocationDetails from "@/components/LocationDetails";

import { Storefront } from "@mui/icons-material";
import { Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { OrganizationResponse } from "@/types/organizations";

const DetailsStack = styled(Stack)(({ theme }) => ({
  padding: theme.spacing(2),
  gap: theme.spacing(1),
}));

interface StoreInfoAccordionProps {
  organization: OrganizationResponse;
}

const StoreInfoAccordion = ({ organization }: StoreInfoAccordionProps) => {
  const tOrder = useTranslations("order");

  return (
    <CustomizedAccordions
      summary={
        <>
          <Storefront color="primary" fontSize="small" />
          <Typography component="span" variant="subtitle2">
            {tOrder("storeInfo")}
          </Typography>
        </>
      }
    >
      <DetailsStack>
        <LocationDetails organization={organization} showMap={false} />
      </DetailsStack>
    </CustomizedAccordions>
  );
};

export default StoreInfoAccordion;
