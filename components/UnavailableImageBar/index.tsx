// https://github.com/mui/material-ui/blob/v9.5.0/docs/data/material/components/image-list/image-list.md#image-list-with-title-bars
import { ImageListItemBar, imageListItemBarClasses } from "@mui/material";
import { styled } from "@mui/material/styles";

const UnavailableImageBar = styled(ImageListItemBar)(({ theme }) => ({
  position: "relative",
  width: "100%",
  alignSelf: "flex-end",
  backgroundColor: theme.vars.palette.error.main,
  zIndex: 1,

  [`& .${imageListItemBarClasses.titleWrap}`]: {
    padding: theme.spacing(0.75, 1),
  },

  [`& .${imageListItemBarClasses.title}`]: {
    ...theme.typography.caption,
    color: theme.vars.palette.error.contrastText,
    fontWeight: "bold",
    textAlign: "center",
    whiteSpace: "pre-line",
    overflowWrap: "anywhere",
  },

  "& ~ *": {
    position: "absolute",
    filter: "grayscale(1)",
    opacity: 0.5,
  },
}));

export default UnavailableImageBar;
