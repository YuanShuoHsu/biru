"use client";

import { useTranslations } from "next-intl";
import useSWR, { useSWRConfig } from "swr";
import useSWRImmutable from "swr/immutable";

import ErrorAlert from "@/components/ErrorAlert";
import { StyledCardContent } from "@/components/FormCard";

import { Alert, Card, CircularProgress, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import type {
  CurrentTabletResponse,
  PollTabletPairingDto,
  TabletPairingPollResponse,
  TabletPairingResponse,
} from "@/types/tablets";

import { type FetchError, sendRequest } from "@/utils/fetcher";
import { retryWithBackoff } from "@/utils/retry";

const PAIRINGS_URL = "/api/tablet-pairings";
const CREATE_RETRY_INTERVAL_MS = 5_000;
const QR_CODE_SIZE = 240;

const createPairing = (url: string) =>
  sendRequest<TabletPairingResponse>()(url);

const pollPairing = ([url, pollSecret]: readonly [string, string]) =>
  sendRequest<TabletPairingPollResponse, PollTabletPairingDto>()(url, {
    arg: { pollSecret },
  });

const CenterCardContent = styled(StyledCardContent)({
  alignItems: "center",
});

const StyledCircularProgress = styled(CircularProgress)({
  alignSelf: "center",
});

const CodeTypography = styled(Typography)(({ theme }) => ({
  fontWeight: "bold",
  letterSpacing: "0.1em",
  whiteSpace: "nowrap",

  [theme.breakpoints.down("sm")]: {
    fontSize: theme.typography.h3.fontSize,
  },

  "& span + span": {
    marginInlineStart: theme.spacing(2),
  },
}));

const QrCodeImage = styled("img")({
  width: QR_CODE_SIZE,
  height: QR_CODE_SIZE,
});

const StepList = styled("ol")(({ theme }) => ({
  ...theme.typography.body1,
  margin: 0,
  paddingInlineStart: theme.spacing(3),
  listStyle: "decimal",
}));

interface TabletPairingProps {
  confirmTablet: () => Promise<CurrentTabletResponse | null | undefined>;
}

const TabletPairing = ({ confirmTablet }: TabletPairingProps) => {
  const { cache } = useSWRConfig();

  const tCommon = useTranslations("common");
  const tTablet = useTranslations("tablet");

  const {
    data: pairing,
    error,
    mutate: mutatePairing,
  } = useSWRImmutable<TabletPairingResponse, FetchError>(
    PAIRINGS_URL,
    createPairing,
    {
      onError: () => undefined,
      onErrorRetry: (error, key, config, revalidate, options) =>
        retryWithBackoff(CREATE_RETRY_INTERVAL_MS)(
          error,
          key,
          config,
          (retryOptions) =>
            cache.get(key)?.data ? undefined : revalidate(retryOptions),
          options,
        ),
    },
  );

  const pollInterval = (pairing?.interval ?? 0) * 1000;

  const finishPairing = async () => {
    await mutatePairing(undefined, { revalidate: false });

    try {
      if (!(await confirmTablet())) await mutatePairing();
    } catch {
      setTimeout(finishPairing, pollInterval);
    }
  };

  // https://www.rfc-editor.org/rfc/rfc8628#section-3.5
  const { error: pollError } = useSWR<TabletPairingPollResponse, FetchError>(
    pairing ? [`${PAIRINGS_URL}/${pairing.id}/poll`, pairing.pollSecret] : null,
    pollPairing,
    {
      onError: (error) => {
        if (error.status === 404) finishPairing();
      },
      onErrorRetry: (error, ...args) => {
        if (error.status !== 404)
          retryWithBackoff(pollInterval)(error, ...args);
      },
      onSuccess: ({ status }) => {
        if (status === "approved") finishPairing();
      },
      refreshInterval: pollInterval,
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
    },
  );

  if (!pairing)
    return error ? (
      <ErrorAlert onRetry={() => mutatePairing()} />
    ) : (
      <StyledCircularProgress aria-label={tCommon("loading")} />
    );

  return (
    <Card variant="outlined">
      <CenterCardContent>
        <Typography component="h1" variant="h5">
          {tTablet("pairing.title")}
        </Typography>
        <CodeTypography variant="h2">
          <span>{pairing.code.slice(0, 4)}</span>
          <span>{pairing.code.slice(4)}</span>
        </CodeTypography>
        <QrCodeImage
          alt={tTablet("pairing.qrCode")}
          src={`data:image/svg+xml,${encodeURIComponent(pairing.qrSvg)}`}
        />
        <StepList>
          <li>{tTablet("pairing.steps.open")}</li>
          <li>{tTablet("pairing.steps.approve")}</li>
          <li>{tTablet("pairing.steps.done")}</li>
        </StepList>
        <Typography align="center" color="textSecondary" variant="body2">
          {tTablet("pairing.expiry")}
        </Typography>
        {pollError && (
          <Alert severity="warning">{tTablet("pairing.reconnecting")}</Alert>
        )}
      </CenterCardContent>
    </Card>
  );
};

export default TabletPairing;
