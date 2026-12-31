import { WarningAmber } from "@mui/icons-material";
import { Badge, type BadgeProps } from "@mui/material";

interface CartBadgeProps extends BadgeProps {
  needsAdjustment: boolean;
}

// Badge 的內容對螢幕閱讀器隱藏，needsAdjustment 的說明要放在外層的按鈕
// https://mui.com/material-ui/react-badge/#accessibility
const CartBadge = ({
  badgeContent,
  needsAdjustment,
  ...rest
}: CartBadgeProps) => (
  <Badge
    badgeContent={
      needsAdjustment ? <WarningAmber fontSize="inherit" /> : badgeContent
    }
    color={needsAdjustment ? "warning" : "secondary"}
    {...rest}
  />
);

export default CartBadge;
