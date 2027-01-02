import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Pause, PlayArrow } from "@mui/icons-material";
import { IconButton, Stack } from "@mui/material";
import { alpha, styled } from "@mui/material/styles";

const ControlStack = styled(Stack)(({ theme }) => ({
  position: "absolute",
  right: theme.spacing(1),
  bottom: theme.spacing(1),
  zIndex: 2,
}));

export const ControlButton = styled(IconButton)(({ theme }) => ({
  backgroundColor: alpha(theme.palette.common.black, 0.5),
  color: theme.vars.palette.common.white,

  "&:hover": {
    backgroundColor: alpha(theme.palette.common.black, 0.7),

    "@media (hover: none)": {
      backgroundColor: alpha(theme.palette.common.black, 0.5),
    },
  },

  "&.Mui-focusVisible": {
    outline: `2px solid ${theme.vars.palette.primary.main}`,
  },
}));

interface MediaControlsProps {
  children?: ReactNode;
  decorative?: boolean;
  label?: string;
  onToggle: () => void;
  playing: boolean;
  type: "model" | "video";
}

const MediaControls = ({
  children,
  decorative = false,
  label,
  onToggle,
  playing,
  type,
}: MediaControlsProps) => {
  const tOrder = useTranslations("order");

  return (
    <ControlStack direction="row" spacing={1}>
      {children}
      <ControlButton
        aria-label={
          label ??
          tOrder(`menuItem.media.${playing ? "pause" : "play"}.${type}`)
        }
        onClick={onToggle}
        tabIndex={decorative ? -1 : undefined}
      >
        {playing ? <Pause /> : <PlayArrow />}
      </ControlButton>
    </ControlStack>
  );
};

export default MediaControls;
