"use client";

import { useTranslations } from "next-intl";
import { useSnackbar } from "notistack";

import { ContentCopy } from "@mui/icons-material";
import { Chip, type ChipProps, Tooltip } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledChip = styled(Chip)<ChipProps>({
  width: "fit-content",
});

interface SharedCartCodeChipProps {
  code: string;
}

const SharedCartCodeChip = ({ code }: SharedCartCodeChipProps) => {
  const { enqueueSnackbar } = useSnackbar();

  const tOrder = useTranslations("order");

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);

      enqueueSnackbar(tOrder("sharedCart.code.copied", { code }), {
        variant: "success",
      });
    } catch {
      enqueueSnackbar(tOrder("complete.copyFailed"), { variant: "error" });
    }
  };

  return (
    <Tooltip describeChild title={tOrder("sharedCart.code.copy")}>
      <StyledChip
        color="primary"
        icon={<ContentCopy />}
        label={tOrder("sharedCart.code.current", { code })}
        onClick={handleCopy}
        size="small"
        variant="outlined"
      />
    </Tooltip>
  );
};

export default SharedCartCodeChip;
