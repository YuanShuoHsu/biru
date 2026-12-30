// https://mui.com/material-ui/react-table/#DenseTable.tsx

"use client";

import { useFormatter, useTranslations } from "next-intl";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import type { MyMemberTier } from "@/types/points";

const StyledTableCell = styled(TableCell)(({ theme }) => ({
  paddingInline: theme.spacing(1),
}));

interface TierTableProps {
  memberTier: MyMemberTier;
}

const TierTable = ({
  memberTier: { currency, gifts, renewalDiscount, tier: currentTier },
}: TierTableProps) => {
  const format = useFormatter();
  const formatMoney = useFormatMoney();

  const tAuth = useTranslations("auth");

  return (
    <TableContainer>
      <Table aria-label={tAuth("memberTier.rules.label")} size="small">
        <TableHead>
          <TableRow>
            {(["tier", "upgrade", "retain", "gift"] as const).map((column) => (
              <StyledTableCell key={column}>
                {tAuth(`memberTier.rules.table.${column}`)}
              </StyledTableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {gifts.map(
            ({ name, renewalGift, requiredPoints, retentionPoints, tier }) => (
              <TableRow key={tier} selected={tier === currentTier}>
                <StyledTableCell component="th" scope="row">
                  {name}
                </StyledTableCell>
                {[requiredPoints, retentionPoints].map((points, index) => (
                  <StyledTableCell key={index}>
                    {tAuth("memberTier.threshold", {
                      points: format.number(points),
                    })}
                  </StyledTableCell>
                ))}
                <StyledTableCell>
                  {tAuth(
                    `memberTier.rules.table.gifts.${renewalGift ?? "none"}`,
                    { amount: formatMoney(renewalDiscount, currency) },
                  )}
                </StyledTableCell>
              </TableRow>
            ),
          )}
        </TableBody>
      </Table>
    </TableContainer>
  );
};

export default TierTable;
