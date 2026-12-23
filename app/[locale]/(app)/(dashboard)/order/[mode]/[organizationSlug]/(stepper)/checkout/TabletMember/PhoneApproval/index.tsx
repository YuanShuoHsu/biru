"use client";

import { useTranslations } from "next-intl";
import useSWR from "swr";
import useSWRImmutable from "swr/immutable";

import ErrorAlert from "@/components/ErrorAlert";

import { CircularProgress, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import type {
  MemberGrantCart,
  TabletMemberApproval,
  TabletMemberApprovalStatus,
  TabletMemberGrant,
} from "@/types/memberBarcodes";

import { type FetchError, sendRequest } from "@/utils/fetcher";
import { retryWithBackoff } from "@/utils/retry";
import { MEMBER_APPROVALS_URL } from "@/utils/tabletMember";

const POLL_INTERVAL_MS = 2_000;
const QR_CODE_SIZE = 240;

const StyledStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(2),
}));

const QrCodeImage = styled("img")(({ theme }) => ({
  width: QR_CODE_SIZE,
  height: QR_CODE_SIZE,
  borderRadius: theme.shape.borderRadius,
}));

interface PhoneApprovalProps {
  cart: MemberGrantCart;
  onApprove: (
    memberGrant: TabletMemberGrant,
    couponCode: string | null,
  ) => void;
  requestId: string;
}

const PhoneApproval = ({ cart, onApprove, requestId }: PhoneApprovalProps) => {
  const tCommon = useTranslations("common");
  const tOrder = useTranslations("order");

  const {
    data: approval,
    error,
    mutate: renewApproval,
  } = useSWRImmutable<TabletMemberApproval, FetchError>(
    [MEMBER_APPROVALS_URL, requestId],
    ([url]: [string, string]) =>
      sendRequest<TabletMemberApproval, MemberGrantCart>()(url, { arg: cart }),
    { onError: () => undefined, shouldRetryOnError: false },
  );

  useSWR<TabletMemberApprovalStatus, FetchError>(
    approval ? `${MEMBER_APPROVALS_URL}/${approval.id}` : null,
    {
      onError: ({ status }) => {
        if (status === 404) void renewApproval();
      },
      onErrorRetry: (error, ...args) => {
        if (error.status !== 404)
          retryWithBackoff(POLL_INTERVAL_MS)(error, ...args);
      },
      onSuccess: ({ couponCode, memberGrant }) => {
        if (memberGrant) onApprove(memberGrant, couponCode);
      },
      refreshInterval: POLL_INTERVAL_MS,
    },
  );

  if (error) return <ErrorAlert onRetry={() => renewApproval()} />;

  return (
    <StyledStack>
      {approval ? (
        <QrCodeImage
          alt={tOrder("checkout.tabletMember.approvalQrCode")}
          src={`data:image/svg+xml,${encodeURIComponent(approval.qrSvg)}`}
        />
      ) : (
        <CircularProgress aria-label={tCommon("loading")} />
      )}
      <Typography variant="body2">
        {tOrder("checkout.tabletMember.approvalHint")}
      </Typography>
    </StyledStack>
  );
};

export default PhoneApproval;
