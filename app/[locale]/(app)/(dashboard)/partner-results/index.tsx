"use client";

import { useFormatter, useTranslations } from "next-intl";

import {
  StyledCardContent,
  StyledCardHeader,
  StyledListItem,
} from "@/components/FormCard";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import {
  Card,
  Chip,
  List,
  ListItemText,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import type { PartnerResults as PartnerResultsType } from "@/types/partners";

const MONTH_FIELDS = ["orders", "newCustomers", "clicks"] as const;

const ADJUSTMENT_FIELDS = [
  "clawback",
  "carriedOver",
  "withholdingTax",
  "healthSupplement",
] as const;

const ChipsStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

const SettlementListItem = styled(StyledListItem)({
  paddingRight: 0,
});

const NoWrapTableCell = styled(TableCell)({
  whiteSpace: "nowrap",
});

interface PartnerResultsProps {
  results: PartnerResultsType;
}

const PartnerResults = ({
  results: {
    codes,
    currency,
    months,
    partnerName,
    settlements,
    unsettledCommission,
  },
}: PartnerResultsProps) => {
  const format = useFormatter();

  const formatMoney = useFormatMoney();

  const tCommon = useTranslations("common");
  const tPartnerResults = useTranslations("partnerResults");

  const formatMonth = (month: string) =>
    format.dateTime(new Date(`${month}-01T00:00:00Z`), {
      month: "short",
      timeZone: "UTC",
      year: "numeric",
    });

  return (
    <>
      <Card variant="outlined">
        <StyledCardHeader
          subheader={tPartnerResults("label")}
          title={partnerName}
        />
        <StyledCardContent>
          <ChipsStack direction="row">
            {codes.map(({ code, isDisabled }) => (
              <Chip
                color={isDisabled ? "default" : "primary"}
                key={code}
                label={
                  isDisabled ? tPartnerResults("codeDisabled", { code }) : code
                }
                variant="outlined"
              />
            ))}
          </ChipsStack>
          <div>
            <Typography color="textSecondary" variant="body2">
              {tPartnerResults("unsettledCommission")}
            </Typography>
            <Typography variant="h5">
              {formatMoney(unsettledCommission, currency)}
            </Typography>
          </div>
        </StyledCardContent>
      </Card>
      <Card variant="outlined">
        <StyledCardHeader
          subheader={tPartnerResults("settlementsNote")}
          title={tPartnerResults("settlements")}
        />
        <StyledCardContent>
          {settlements.length ? (
            <List disablePadding>
              {settlements.map((settlement, index) => {
                const { month, netPay, paidOn, payable } = settlement;
                const adjustments = ADJUSTMENT_FIELDS.flatMap((field) =>
                  settlement[field]
                    ? [
                        `${tPartnerResults(field)} ${formatMoney(settlement[field], currency)}`,
                      ]
                    : [],
                );

                return (
                  <SettlementListItem
                    disableGutters
                    divider={index < settlements.length - 1}
                    key={month}
                    secondaryAction={
                      paidOn ? (
                        <Chip
                          color="success"
                          label={tPartnerResults("paid", {
                            date: format.dateTime(new Date(paidOn), "date"),
                          })}
                          size="small"
                          variant="outlined"
                        />
                      ) : (
                        !!payable && (
                          <Chip
                            label={tPartnerResults("unpaid")}
                            size="small"
                            variant="outlined"
                          />
                        )
                      )
                    }
                  >
                    <ListItemText
                      primary={`${formatMonth(month)} ${tPartnerResults(
                        "netPay",
                        {
                          amount: formatMoney(netPay ?? payable, currency),
                        },
                      )}`}
                      secondary={[
                        `${tPartnerResults("commission")} ${formatMoney(settlement.commission, currency)}`,
                        ...adjustments,
                      ].join(tCommon("delimiter"))}
                    />
                  </SettlementListItem>
                );
              })}
            </List>
          ) : (
            <Typography color="textSecondary" variant="body2">
              {tPartnerResults("noSettlements")}
            </Typography>
          )}
        </StyledCardContent>
      </Card>
      <Card variant="outlined">
        <StyledCardHeader
          subheader={tPartnerResults("monthsNote")}
          title={tPartnerResults("months")}
        />
        <StyledCardContent>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <NoWrapTableCell>{tPartnerResults("month")}</NoWrapTableCell>
                  <NoWrapTableCell align="right">
                    {tPartnerResults("commission")}
                  </NoWrapTableCell>
                  {MONTH_FIELDS.map((field) => (
                    <NoWrapTableCell align="right" key={field}>
                      {tPartnerResults(field)}
                    </NoWrapTableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {months.map((row) => (
                  <TableRow key={row.month}>
                    <NoWrapTableCell>{formatMonth(row.month)}</NoWrapTableCell>
                    <NoWrapTableCell align="right">
                      {formatMoney(row.commission, currency)}
                    </NoWrapTableCell>
                    {MONTH_FIELDS.map((field) => (
                      <TableCell align="right" key={field}>
                        {format.number(row[field])}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </StyledCardContent>
      </Card>
    </>
  );
};

export default PartnerResults;
