"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useEffect, useState } from "react";
import useSWR from "swr";

import { menuSocket } from "@/app/socket";

import { StyledCardContent, StyledCardHeader } from "@/components/FormCard";

import { useSocketConnection } from "@/hooks/useSocketConnection";

import { useTablet } from "@/providers/tablet-provider";

import { RoomService } from "@mui/icons-material";
import { Alert, Button, Card, Stack, Typography } from "@mui/material";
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

const ButtonStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

interface ServiceCallCardProps {
  organizationSlug: string;
}

const ServiceCallCard = ({ organizationSlug }: ServiceCallCardProps) => {
  const tablet = useTablet();

  const tCommon = useTranslations("common");
  const tOrder = useTranslations("order");

  const [callingType, setCallingType] = useState<ServiceCallType | null>(null);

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
    setCallingType(type);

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
      setCallingType(null);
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

  return (
    <Card
      aria-label={tOrder("serviceCall.title")}
      role="region"
      variant="outlined"
    >
      <StyledCardHeader
        avatar={<RoomService color="primary" />}
        slotProps={{
          subheader: { variant: "caption" },
          title: { variant: "subtitle2" },
        }}
        subheader={
          isScanRequired
            ? tOrder("serviceCall.rescan")
            : tOrder("serviceCall.table", { tableNumber: data!.tableNumber })
        }
        title={tOrder("serviceCall.title")}
      />
      <StyledCardContent>
        {!isScanRequired && (
          <>
            {data!.calls.map(({ status, type }) => (
              <Alert
                key={type}
                severity={status === "accepted" ? "success" : "info"}
              >
                {tOrder(`serviceCall.type.${type}`)}
                {tCommon("colon")}
                {tOrder(`serviceCall.status.${status}`)}
              </Alert>
            ))}
            {!!callableTypes.length && (
              <ButtonStack direction="row">
                {callableTypes.map((type) => (
                  <Button
                    disabled={!!callingType}
                    key={type}
                    loading={callingType === type}
                    onClick={() => handleCall(type)}
                    variant="outlined"
                  >
                    {tOrder(`serviceCall.type.${type}`)}
                  </Button>
                ))}
              </ButtonStack>
            )}
          </>
        )}
        <Typography color="textSecondary" variant="caption">
          {tOrder("serviceCall.emergency")}
        </Typography>
      </StyledCardContent>
    </Card>
  );
};

export default ServiceCallCard;
