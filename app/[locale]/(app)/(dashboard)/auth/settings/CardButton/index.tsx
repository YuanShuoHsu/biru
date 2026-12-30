import { Button } from "@mui/material";
import { styled } from "@mui/material/styles";

// https://mui.com/material-ui/guides/typescript/#complications-with-the-component-prop
const CardButton = styled(Button)(({ theme }) => ({
  [theme.breakpoints.down("sm")]: {
    width: "100%",
  },
})) as typeof Button;

export default CardButton;
