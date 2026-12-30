"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { io } from "next/cache";
import { useNow, useTranslations } from "next-intl";
import { use } from "react";

import { STORE_TIMEZONE } from "@/constants/timezone";

import { useStoreAddress } from "@/hooks/useStoreAddress";
import { useStoreOpeningLabel } from "@/hooks/useStoreOpeningLabel";

import { Storefront } from "@mui/icons-material";
import {
  Avatar,
  Card,
  CardActionArea,
  CardHeader,
  Chip,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import type { OrganizationResponse } from "@/types/organizations";

import { isOpenAt } from "@/utils/openingHours";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const StyledStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
}));

const StyledCardHeader = styled(CardHeader)({
  "& .MuiCardHeader-action": {
    alignSelf: "center",
    margin: 0,
  },
});

interface OrderStoreCardsProps {
  mode: string;
  organizations: OrganizationResponse[];
}

const OrderStoreCards = ({ mode, organizations }: OrderStoreCardsProps) => {
  // https://nextjs.org/docs/app/api-reference/functions/io#usage
  use(io());
  const now = dayjs(useNow({ updateInterval: 60_000 })).tz(STORE_TIMEZONE);

  const getOpeningLabel = useStoreOpeningLabel();
  const getStoreAddress = useStoreAddress();

  const tHomeStores = useTranslations("home.stores");
  const tOrder = useTranslations("order");

  return (
    <StyledStack>
      <Typography component="h1" variant="h6">
        {tOrder("mode.pickup.storePrompt")}
      </Typography>
      {organizations.map((organization) => {
        const { comingSoon, id, logo, name, openingHours, slug, specialHours } =
          organization;
        const isOpen =
          !comingSoon && isOpenAt(openingHours ?? "", now, specialHours);

        return (
          <Card key={id} variant="outlined">
            <CardActionArea href={`/order/${mode}/${slug}`}>
              <StyledCardHeader
                action={
                  <Chip
                    color={comingSoon ? "info" : isOpen ? "success" : "default"}
                    label={
                      comingSoon
                        ? getOpeningLabel(organization)
                        : tHomeStores(isOpen ? "open" : "closed")
                    }
                    size="small"
                  />
                }
                avatar={
                  <Avatar alt={name} src={logo || undefined}>
                    <Storefront />
                  </Avatar>
                }
                slotProps={{ title: { variant: "subtitle1" } }}
                subheader={getStoreAddress(organization)}
                title={name}
              />
            </CardActionArea>
          </Card>
        );
      })}
    </StyledStack>
  );
};

export default OrderStoreCards;
