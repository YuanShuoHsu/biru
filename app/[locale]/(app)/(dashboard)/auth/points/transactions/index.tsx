"use client";

import { useFormatter, useTranslations } from "next-intl";

import FormCard, {
  StyledCardContent,
  StyledCardHeader,
  StyledStackedListItem,
} from "@/components/FormCard";
import PaginationActions, {
  StyledTablePagination,
} from "@/components/PaginationActions";

import { getPageSizeOptions } from "@/constants/pagination";

import { usePathname, useRouter } from "@/i18n/navigation";

import {
  EmojiEvents,
  LocalOffer,
  ShoppingBag,
  Stars,
  Storefront,
} from "@mui/icons-material";
import {
  Avatar,
  Button,
  Card,
  CardHeader,
  Link,
  List,
  ListItemAvatar,
  ListItemText,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import type { MyPoints } from "@/types/points";

const StyledTypography = styled(Typography)({
  fontWeight: "bold",
});

const StyledAvatar = styled(Avatar)(({ theme }) => ({
  backgroundColor: theme.vars.palette.primary.main,
}));

const StyledListItemText = styled(ListItemText)({
  "& .MuiListItemText-primary": {
    fontWeight: "bold",
  },
});

const StyledExpiringLink = styled(Link)({
  alignSelf: "flex-start",
});

const StyledTransactionCardHeader = styled(CardHeader)(({ theme }) => ({
  "& .MuiCardHeader-action": {
    margin: 0,
    marginLeft: theme.spacing(2),
    alignSelf: "center",
  },
}));

interface PointsProps {
  page: number;
  pageSize: number;
  points: MyPoints;
}

const Points = ({ page, pageSize, points }: PointsProps) => {
  const format = useFormatter();

  const pathname = usePathname();

  const router = useRouter();

  const tAuth = useTranslations("auth");
  const tCommon = useTranslations("common");
  const tOrder = useTranslations("order");

  const rowsPerPageOptions = getPageSizeOptions(pageSize);

  const transactions = points.transactions;

  const transactionsTotal = points.transactionsTotal;

  const organizationCount = new Set(
    transactions
      .map((transaction) => transaction.organizationName)
      .filter(Boolean),
  ).size;

  const handlePageChange = (
    _event: React.MouseEvent<HTMLButtonElement> | null,
    newPage: number,
  ) =>
    router.replace(
      `${pathname}?${new URLSearchParams({
        page: String(newPage + 1),
        pageSize: String(pageSize),
      })}`,
    );

  const handleRowsPerPageChange = (
    event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) =>
    router.replace(
      `${pathname}?${new URLSearchParams({
        page: "1",
        pageSize: event.target.value,
      })}`,
    );

  return (
    <FormCard>
      <StyledCardHeader
        action={
          <Button href="/rewards" size="small" variant="outlined">
            {tAuth("points.redeem.title")}
          </Button>
        }
        title={
          <StyledTypography color="primary" variant="h6">
            {tAuth("points.transactions.label")}
          </StyledTypography>
        }
      />
      <StyledCardContent>
        <List disablePadding>
          <StyledStackedListItem
            disablePadding
            secondaryAction={
              <StyledTypography color="primary" variant="h5">
                {tAuth("points.points", {
                  count: points.balance,
                  points: format.number(points.balance),
                })}
              </StyledTypography>
            }
          >
            <ListItemAvatar>
              <StyledAvatar>
                <Stars fontSize="small" />
              </StyledAvatar>
            </ListItemAvatar>
            <StyledListItemText
              primary={tAuth("points.balance")}
              slotProps={{ primary: { variant: "subtitle2" } }}
            />
          </StyledStackedListItem>
        </List>
        {points.expiringSoon.map((expiring) => (
          <StyledExpiringLink
            color="textSecondary"
            href="/rewards"
            key={expiring.expiresAt}
            underline="always"
            variant="body2"
          >
            {tAuth("points.expiringSoon", {
              count: expiring.points,
              date: format.dateTime(new Date(expiring.expiresAt), "date"),
              points: format.number(expiring.points),
            })}
          </StyledExpiringLink>
        ))}
        {transactions.length === 0 && (
          <Typography color="textSecondary" variant="body2">
            {tAuth("points.transactions.empty")}
          </Typography>
        )}
        {transactions.map((transaction) => (
          <Card key={transaction.id} variant="outlined">
            <StyledTransactionCardHeader
              action={
                <StyledTypography
                  color={transaction.points > 0 ? "primary" : "textSecondary"}
                  variant="body2"
                >
                  {tAuth("points.points", {
                    count: transaction.points,
                    points: format.number(transaction.points, {
                      signDisplay: "exceptZero",
                    }),
                  })}
                </StyledTypography>
              }
              avatar={
                <StyledAvatar>
                  {transaction.type === "earn" ||
                  transaction.type === "revoke" ? (
                    <ShoppingBag fontSize="small" />
                  ) : transaction.isReward ? (
                    <EmojiEvents fontSize="small" />
                  ) : transaction.type === "adjust" ? (
                    <Storefront fontSize="small" />
                  ) : (
                    <LocalOffer fontSize="small" />
                  )}
                </StyledAvatar>
              }
              slotProps={{
                subheader: { variant: "caption" },
                title: { variant: "subtitle2" },
              }}
              subheader={[
                (organizationCount > 1 || transaction.type === "adjust") &&
                  transaction.organizationName,
                format.dateTime(new Date(transaction.createdAt), "short"),
                transaction.type === "earn" || transaction.type === "revoke"
                  ? (transaction.confirmationNumber ||
                      transaction.orderNumber) &&
                    `${tOrder("complete.transaction.orderNo")} ${transaction.confirmationNumber || transaction.orderNumber}`
                  : transaction.couponCode &&
                    `${tAuth("coupons.label")} ${transaction.couponCode}`,
                transaction.points > 0 &&
                  transaction.expiresAt &&
                  tAuth("points.validUntil", {
                    date: format.dateTime(
                      new Date(transaction.expiresAt),
                      "date",
                    ),
                  }),
              ]
                .filter(Boolean)
                .join(tCommon("middleDot"))}
              title={tAuth(
                `points.type.${
                  !transaction.isReward
                    ? transaction.type
                    : transaction.points > 0
                      ? "reward"
                      : "rewardWithdrawn"
                }`,
              )}
            />
          </Card>
        ))}
        {transactionsTotal > 0 && (
          <StyledTablePagination
            ActionsComponent={PaginationActions}
            component="div"
            count={transactionsTotal}
            labelDisplayedRows={({ count, from, to }) =>
              tCommon("pagination.labelDisplayedRows", { count, from, to })
            }
            labelRowsPerPage={tCommon("pagination.labelRowsPerPage")}
            onPageChange={handlePageChange}
            onRowsPerPageChange={handleRowsPerPageChange}
            page={page - 1}
            rowsPerPage={pageSize}
            rowsPerPageOptions={rowsPerPageOptions}
          />
        )}
      </StyledCardContent>
    </FormCard>
  );
};

export default Points;
