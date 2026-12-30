"use client";

import { useTranslations } from "next-intl";

import CopyButton from "../CopyButton";

import { DialogContentText, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledStack = styled(Stack)(({ theme }) => ({
  alignItems: "flex-start",
  gap: theme.spacing(2),
}));

const CodeGrid = styled("ul")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: theme.spacing(1, 2),
  width: "100%",
  margin: 0,
  padding: theme.spacing(2),
  listStyle: "none",
  border: `1px solid ${theme.vars.palette.divider}`,
  borderRadius: theme.shape.borderRadius,
}));

const CodeTypography = styled(Typography)({
  fontFamily: "monospace",
  textAlign: "center",
}) as typeof Typography;

interface BackupCodesProps {
  backupCodes: string[];
}

const BackupCodes = ({ backupCodes }: BackupCodesProps) => {
  const tAuth = useTranslations("auth");

  return (
    <StyledStack>
      <DialogContentText>
        {tAuth("settings.twoFactor.backupCodes.description")}
      </DialogContentText>
      <CodeGrid>
        {backupCodes.map((backupCode) => (
          <CodeTypography component="li" key={backupCode} variant="body2">
            {backupCode}
          </CodeTypography>
        ))}
      </CodeGrid>
      <CopyButton
        copiedMessage={tAuth("settings.twoFactor.backupCodes.copied")}
        label={tAuth("settings.twoFactor.backupCodes.copy")}
        text={backupCodes.join("\n")}
      />
    </StyledStack>
  );
};

export default BackupCodes;
