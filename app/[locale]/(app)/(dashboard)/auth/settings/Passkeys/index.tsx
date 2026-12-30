"use client";

import { useTranslations } from "next-intl";
import { useSnackbar } from "notistack";
import { useState } from "react";
import useSWR from "swr";

import CardButton from "../CardButton";
import PasskeyItem from "./PasskeyItem";

import ErrorAlert from "@/components/ErrorAlert";
import FormCard, {
  StyledCardContent,
  StyledCardHeader,
} from "@/components/FormCard";

import { authClient } from "@/lib/auth-client";

import { Add, Fingerprint } from "@mui/icons-material";
import { Stack, Typography } from "@mui/material";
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

  const addErrorMessage = ({
    code,
    message,
  }: {
    code?: string;
    message?: string;
  }) => {
    if (
      code === "ERROR_CEREMONY_ABORTED" ||
      code === "ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY"
    )
      return tAuth("settings.passkeys.addErrors.cancelled");
    if (code === "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED")
      return tAuth("settings.passkeys.addErrors.previouslyRegistered");
    // 瀏覽器端的 WebAuthn 錯誤沒有經過後端翻譯
    if (
      !code ||
      !message ||
      code.startsWith("ERROR_") ||
      code === "UNKNOWN_ERROR"
    )
      return tAuth("settings.passkeys.addErrors.failed");

    return message;
  };

  const handleAdd = async () => {
    setAdding(true);

    try {
      // name 會成為驗證器裡顯示的帳號名稱，所以建立時不帶，建立後再寫入裝置名稱
      const { data, error } = await authClient.passkey.addPasskey();

      if (error) {
        enqueueSnackbar(addErrorMessage(error), { variant: "error" });

        return;
      }

      const deviceName = formatUserAgent(
        navigator.userAgent,
        tCommon("delimiter"),
      );
      if (deviceName)
        await authClient.passkey
          .updatePasskey({ id: data.id, name: deviceName })
          .catch(() => null);

      await mutate();

      enqueueSnackbar(tAuth("settings.passkeys.addSuccess"), {
        variant: "success",
      });
    } catch {
      enqueueSnackbar(tAuth("settings.passkeys.addErrors.failed"), {
        variant: "error",
      });
    } finally {
      setAdding(false);
    }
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
          <CardButton
            loading={adding}
            loadingPosition="start"
            onClick={handleAdd}
            size="small"
            startIcon={<Add />}
            variant="outlined"
          >
            {tAuth("settings.passkeys.add")}
          </CardButton>
        </StyledStack>
      </StyledCardContent>
    </FormCard>
  );
};

export default Passkeys;
