// https://mui.com/material-ui/react-badge/#system-CustomizedBadges.tsx

import CartBadge from "@/components/CartBadge";

import { styled } from "@mui/material/styles";

const StyledBadge = styled(CartBadge)(({ theme }) => ({
  "& .MuiBadge-badge": {
    padding: "0 4px",
    right: -3,
    top: 13,
    border: `2px solid ${theme.vars.palette.primary.main}`,

    [theme.getColorSchemeSelector("dark")]: {
      borderColor: theme.vars.palette.background.paper,
    },
  },
}));

export default StyledBadge;
