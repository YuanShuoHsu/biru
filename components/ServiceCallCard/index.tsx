"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useEffect, useState } from "react";
import useSWR from "swr";

import { menuSocket } from "@/app/socket";

import { useSocketConnection } from "@/hooks/useSocketConnection";

import { useTablet } from "@/providers/tablet-provider";

import { RoomService } from "@mui/icons-material";
import {
  Alert,
  Button,
  ListSubheader,
  Menu,
  MenuItem,
  Stack,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { serviceCallTypeValues } from "@/types/api";
import type {
  CreateServiceCallDto,
  ServiceCallType,
  TableServiceCallsResponse,
} from "@/types/serviceCalls";

import { getErrorMessage } from "@/utils/errors";
import { type FetchError, fetcher } from "@/utils/fetcher";

const POLL_INTERVAL_MS = 15_000;

const RegionStack = styled(Stack, {
  shouldForwardProp: (prop) => prop !== "fullWidth",
})<{ fullWidth: boolean }>(({ fullWidth, theme }) => ({
  alignItems: "flex-start",
  flexBasis: fullWidth ? "100%" : "auto",
  gap: theme.spacing(1),
}));

const StyledAlert = styled(Alert)({
  width: "100%",
});

const StyledListSubheader = styled(ListSubheader)(({ theme }) => ({
  ...theme.typography.caption,
  maxWidth: theme.spacing(32),
  paddingBlock: theme.spacing(1),
}));

interface ServiceCallCardProps {
  organizationSlug: string;
}

const ServiceCallCard = ({ organizationSlug }: ServiceCallCardProps) => {
  const tablet = useTablet();

  const tCommon = useTranslations("common");
  const tOrder = useTranslations("order");

  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [isCalling, setIsCalling] = useState(false);

  const { isConnected } = useSocketConnection(menuSocket);

  const callsUrl = `/api/organizations/${organizationSlug}/service-calls/table`;

  const { data, error, mutate } = useSWR<TableServiceCallsResponse, FetchError>(
    tablet ? null : callsUrl,
    {
      onError: () => {},
      refreshInterval: isConnected ? 0 : POLL_INTERVAL_MS,
      shouldRetryOnError: false,
    },
  );
  const tableNumber = data?.tableNumber;

  useEffect(() => {
    if (!isConnected || !tableNumber) return;

    const handleUpdate = (updated: { tableNumber: number }) => {
      if (updated.tableNumber === tableNumber) mutate();
    };

    mutate();

    menuSocket.on("tableServiceCallsUpdated", handleUpdate);

    return () => {
      menuSocket.off("tableServiceCallsUpdated", handleUpdate);
    };
  }, [isConnected, mutate, tableNumber]);

  const handleCall = async (type: ServiceCallType) => {
    setAnchorEl(null);
    setIsCalling(true);

    try {
      await mutate(
        fetcher<TableServiceCallsResponse>(callsUrl, {
          body: JSON.stringify({ type } satisfies CreateServiceCallDto),
          headers: { "Content-Type": "application/json" },
          method: "POST",
        }),
        { revalidate: false },
      );
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
      mutate();
    } finally {
      setIsCalling(false);
    }
  };

  const callableTypes = data?.isOpen
    ? serviceCallTypeValues.filter(
        (type) => !data.calls.some((call) => call.type === type),
      )
    : [];
  const isScanRequired = error?.info?.code === "serviceCallTableRequired";

  if (tablet || (!isScanRequired && !data?.isOpen && !data?.calls.length))
    return null;

  const calls = data?.calls ?? [];

  return (
    <RegionStack
      aria-label={tOrder("serviceCall.title")}
      fullWidth={isScanRequired || calls.length > 0}
      role="region"
    >
      {isScanRequired && (
        <StyledAlert icon={<RoomService />} severity="info">
          {tOrder("serviceCall.rescan")}
        </StyledAlert>
      )}
      {!isScanRequired && !!callableTypes.length && (
        <Button
          aria-haspopup="menu"
          loading={isCalling}
          onClick={(event) => setAnchorEl(event.currentTarget)}
          size="small"
          startIcon={<RoomService />}
          variant="outlined"
        >
          {tOrder("serviceCall.title")}
        </Button>
      )}
      {calls.map(({ status, type }) => (
        <StyledAlert
          key={type}
          severity={status === "accepted" ? "success" : "info"}
        >
          {tOrder(`serviceCall.type.${type}`)}
          {tCommon("colon")}
          {tOrder(`serviceCall.status.${status}`)}
        </StyledAlert>
      ))}
      <Menu
        anchorEl={anchorEl}
        onClose={() => setAnchorEl(null)}
        open={!!anchorEl}
      >
        {callableTypes.map((type) => (
          <MenuItem key={type} onClick={() => handleCall(type)}>
            {tOrder(`serviceCall.type.${type}`)}
          </MenuItem>
        ))}
        <StyledListSubheader>
          {tOrder("serviceCall.emergency")}
        </StyledListSubheader>
      </Menu>
    </RegionStack>
  );
};

export default ServiceCallCard;
