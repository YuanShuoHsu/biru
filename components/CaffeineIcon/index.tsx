import { useTranslations } from "next-intl";

import { Bolt } from "@mui/icons-material";
import { amber, green, red } from "@mui/material/colors";
import { styled } from "@mui/material/styles";

import type { CaffeineLevel } from "@/types/menus";

// https://www.mohw.gov.tw/dl-77733-4fa783c8-9a5a-4c54-a991-d10339576237.html
const CAFFEINE_LEVEL_COLORS = {
  Green: green,
  Yellow: amber,
  Red: red,
} as const satisfies Record<CaffeineLevel, unknown>;

const StyledBolt = styled(Bolt, {
  shouldForwardProp: (prop) => prop !== "level",
})<{ level: CaffeineLevel }>(({ level, theme }) => ({
  color: CAFFEINE_LEVEL_COLORS[level][700],

  ...theme.applyStyles("dark", {
    color: CAFFEINE_LEVEL_COLORS[level][300],
  }),
}));

interface CaffeineIconProps {
  level: CaffeineLevel;
}

const CaffeineIcon = ({ level }: CaffeineIconProps) => {
  const tOrder = useTranslations("order");

  return (
    <StyledBolt
      fontSize="small"
      level={level}
      titleAccess={tOrder(`menuItem.caffeineLevels.${level}`)}
    />
  );
};

export default CaffeineIcon;
