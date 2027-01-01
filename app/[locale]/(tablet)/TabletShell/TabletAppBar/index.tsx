// https://mui.com/material-ui/react-app-bar/#hide-app-bar

"use client";

import { useTranslations } from "next-intl";
import { Suspense } from "react";

import CartIconButton from "@/components/HideAppBar/CartIconButton";
import LanguageMenu from "@/components/HideAppBar/LanguageMenu";

import { SCROLL_TRIGGER_THRESHOLD } from "@/constants/scroll";
import { TABLET_PATH } from "@/constants/tablet";

import { usePathname } from "@/i18n/navigation";

import { RestartAlt } from "@mui/icons-material";
import {
  AppBar,
  Button,
  Slide,
  Stack,
  Toolbar,
  Typography,
  useScrollTrigger,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useTablet } from "@/providers/tablet-provider";

const StyledAppBar = styled(AppBar)({
  paddingLeft: "env(safe-area-inset-left)",
  paddingRight: "env(safe-area-inset-right)",
  backgroundImage: "none",
});

const StyledToolbar = styled(Toolbar)(({ theme }) => ({
  gap: theme.spacing(2),
  justifyContent: "space-between",
}));

const EndStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  flexShrink: 0,
  gap: theme.spacing(1),
}));

const TabletAppBar = () => {
  const pathname = usePathname();

  const trigger = useScrollTrigger({ threshold: SCROLL_TRIGGER_THRESHOLD });

  const tablet = useTablet();

  const tTablet = useTranslations("tablet");

  return (
    <Slide appear={false} direction="down" in={!trigger}>
      <StyledAppBar position="sticky">
        <StyledToolbar>
          <Typography noWrap variant="h6">
            {tablet?.tablet.organizationName}
          </Typography>
          <EndStack direction="row">
            <Suspense>
              <LanguageMenu />
            </Suspense>
            {pathname.startsWith(`${TABLET_PATH}/order/`) && <CartIconButton />}
            {pathname !== TABLET_PATH && (
              <Button
                color="inherit"
                onClick={tablet?.restart}
                startIcon={<RestartAlt />}
              >
                {tTablet("restart")}
              </Button>
            )}
          </EndStack>
        </StyledToolbar>
      </StyledAppBar>
    </Slide>
  );
};

export default TabletAppBar;
