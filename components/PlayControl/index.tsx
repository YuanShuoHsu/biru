import { useTranslations } from "next-intl";
import type { Ref } from "react";

import { Pause, PlayArrow } from "@mui/icons-material";
import { IconButton } from "@mui/material";
import { alpha, styled } from "@mui/material/styles";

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

const CenterButton = styled(ControlButton, {
  shouldForwardProp: (prop) => prop !== "passThrough" && prop !== "playing",
})<{ passThrough: boolean; playing: boolean }>(
  ({ passThrough, playing, theme }) => ({
    position: "absolute",
    top: "50%",
    left: "50%",
    transform: "translate(-50%, -50%)",
    width: theme.spacing(7),
    height: theme.spacing(7),
    zIndex: 2,
    pointerEvents: passThrough || playing ? "none" : "auto",

    // 播放中只有用鍵盤移到時才出現
    // https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html
    "&:not(.Mui-focusVisible)": {
      opacity: playing ? 0 : 1,
    },
  }),
);

interface PlayControlProps {
  decorative?: boolean;
  label?: string;
  onToggle: () => void;
  passThrough?: boolean;
  playing: boolean;
  ref?: Ref<HTMLButtonElement>;
  type: "model" | "video";
}

const PlayControl = ({
  decorative = false,
  label,
  onToggle,
  passThrough = false,
  playing,
  ref,
  type,
}: PlayControlProps) => {
  const tOrder = useTranslations("order");

  return (
    <CenterButton
      aria-label={
        label ?? tOrder(`menuItem.media.${playing ? "pause" : "play"}.${type}`)
      }
      onClick={(event) => {
        event.stopPropagation();
        onToggle();
      }}
      passThrough={passThrough}
      playing={playing}
      ref={ref}
      tabIndex={decorative ? -1 : undefined}
    >
      {playing ? <Pause fontSize="large" /> : <PlayArrow fontSize="large" />}
    </CenterButton>
  );
};

export default PlayControl;
