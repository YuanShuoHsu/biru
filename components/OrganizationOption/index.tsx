import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useNow, useTranslations } from "next-intl";

import { STORE_TIMEZONE } from "@/constants/timezone";

import { useStoreAddress } from "@/hooks/useStoreAddress";
import { useStoreOpeningLabel } from "@/hooks/useStoreOpeningLabel";

import { Chip, ListItemText, Stack } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { OrganizationResponse } from "@/types/organizations";

import { isOpenAt } from "@/utils/openingHours";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const StyledStack = styled(Stack)(({ theme }) => ({
  minWidth: 0,
  flex: 1,
  alignItems: "center",
  gap: theme.spacing(2),
  whiteSpace: "normal",
  overflowWrap: "anywhere",
}));

interface OrganizationOptionProps {
  organization: OrganizationResponse;
}

const OrganizationOption = ({ organization }: OrganizationOptionProps) => {
  const now = dayjs(useNow({ updateInterval: 60_000 })).tz(STORE_TIMEZONE);

  const getOpeningLabel = useStoreOpeningLabel();
  const getStoreAddress = useStoreAddress();

  const tHomeStores = useTranslations("home.stores");

  const { comingSoon, name, openingHours, specialHours } = organization;
  const isOpen = !comingSoon && isOpenAt(openingHours ?? "", now, specialHours);

  return (
    <StyledStack direction="row">
      <ListItemText primary={name} secondary={getStoreAddress(organization)} />
      <Chip
        color={comingSoon ? "info" : isOpen ? "success" : "default"}
        label={
          comingSoon
            ? getOpeningLabel(organization)
            : tHomeStores(isOpen ? "open" : "closed")
        }
        size="small"
      />
    </StyledStack>
  );
};

export default OrganizationOption;
