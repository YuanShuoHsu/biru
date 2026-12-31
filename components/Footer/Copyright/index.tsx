"use client";

import { useTranslations } from "next-intl";

import { PLATFORM_TIMEZONE } from "@/constants/timezone";

import { Typography } from "@mui/material";

const Copyright = () => {
  const tHome = useTranslations("home");

  const copyrightLine = tHome("footer.copyright", {
    year: new Date().toLocaleDateString("en", {
      timeZone: PLATFORM_TIMEZONE,
      year: "numeric",
    }),
    brand: tHome("footer.brand"),
  });

  return (
    <Typography color="textSecondary" variant="caption">
      {copyrightLine}
    </Typography>
  );
};

export default Copyright;
