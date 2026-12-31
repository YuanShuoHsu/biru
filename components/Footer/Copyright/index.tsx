"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useTranslations } from "next-intl";

import { PLATFORM_TIMEZONE } from "@/constants/timezone";

import { Typography } from "@mui/material";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const Copyright = () => {
  const tHome = useTranslations("home");

  // 跨年時伺服器的 UTC 還在前一年，要用同一個時區，不然和瀏覽器算出的年份不同
  const copyrightLine = tHome("footer.copyright", {
    year: dayjs().tz(PLATFORM_TIMEZONE).year(),
    brand: tHome("footer.brand"),
  });

  return (
    <Typography color="textSecondary" variant="caption">
      {copyrightLine}
    </Typography>
  );
};

export default Copyright;
