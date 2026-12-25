import { PlayArrow } from "@mui/icons-material";
import { ButtonBase } from "@mui/material";
import { styled } from "@mui/material/styles";

export const PlayButton = styled(ButtonBase)(({ theme }) => ({
  position: "absolute",
  inset: 0,

  "&.Mui-focusVisible": {
    outline: `2px solid ${theme.vars.palette.primary.main}`,
    outlineOffset: "-2px",
  },
}));

export const PlayIcon = styled(PlayArrow)(({ theme }) => ({
  padding: theme.spacing(1),
  backgroundColor: theme.vars.palette.background.paper,
  borderRadius: "50%",
  boxShadow: theme.shadows[2],
  color: theme.vars.palette.text.primary,
  fontSize: theme.spacing(7),
}));
