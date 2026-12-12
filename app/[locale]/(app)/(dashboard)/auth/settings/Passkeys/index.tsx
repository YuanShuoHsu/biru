"use client";

import { useTranslations } from "next-intl";
import { useSnackbar } from "notistack";
import { useState } from "react";
import useSWR from "swr";

import PasskeyItem from "./PasskeyItem";

import ErrorAlert from "@/components/ErrorAlert";
import FormCard, {
  StyledCardContent,
  StyledCardHeader,
} from "@/components/FormCard";

import { authClient } from "@/lib/auth-client";

import { Add, Fingerprint } from "@mui/icons-material";
import { Button, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useSession } from "@/hooks/useSession";

import { formatUserAgent } from "@/utils/auth";
import { toFetchError } from "@/utils/errors";
import type { FetchError } from "@/utils/fetcher";

const StyledTypography = styled(Typography)({
  fontWeight: "bold",
});

const StyledStack = styled(Stack)(({ theme }) => ({
  width: "100%",
  alignItems: "flex-start",
  gap: theme.spacing(2),
}));

const passkeysKey = "passkeys";

export const isPasskeysKey = (key: unknown) =>
  Array.isArray(key) && key[0] === passkeysKey;

export type UserPasskey = NonNullable<
  Awaited<ReturnType<typeof authClient.passkey.listUserPasskeys>>["data"]
>[number];

// https://better-auth.com/docs/plugins/passkey
const Passkeys = () => {
  const [adding, setAdding] = useState(false);

  const session = useSession();

  const {
    data: passkeys = [],
    error,
    mutate,
  } = useSWR<UserPasskey[], FetchError>(
    session ? [passkeysKey, session.user.id] : null,
    async () => {
      const { data, error } = await authClient.passkey.listUserPasskeys();
      if (error) throw toFetchError(error);

      return data;
    },
  );

  const { enqueueSnackbar } = useSnackbar();

  const tAuth = useTranslations("auth");
  const tCommon = useTranslations("common");

  const handleAdd = async () => {
    setAdding(true);

    const { error } = await authClient.passkey.addPasskey({
      name:
        formatUserAgent(navigator.userAgent, tCommon("delimiter")) || undefined,
    });

    setAdding(false);

    if (error) {
      enqueueSnackbar(error.message, { variant: "error" });

      return;
    }

    await mutate();

    enqueueSnackbar(tAuth("settings.passkeys.addSuccess"), {
      variant: "success",
    });
  };

  return (
    <FormCard>
      <StyledCardHeader
        avatar={<Fingerprint color="primary" />}
        subheader={tAuth("settings.passkeys.subtitle")}
        title={
          <StyledTypography color="primary" variant="h6">
            {tAuth("settings.passkeys.label")}
          </StyledTypography>
        }
      />
      <StyledCardContent>
        <StyledStack>
          {error && <ErrorAlert onRetry={() => mutate()} />}
          {passkeys.map((passkey) => (
            <PasskeyItem key={passkey.id} passkey={passkey} />
          ))}
          <Button
            loading={adding}
            loadingPosition="start"
            onClick={handleAdd}
            size="small"
            startIcon={<Add />}
            variant="outlined"
          >
            {tAuth("settings.passkeys.add")}
          </Button>
        </StyledStack>
      </StyledCardContent>
    </FormCard>
  );
};

export default Passkeys;
