import type { ComponentPropsWithRef } from "react";

import { Link } from "@/i18n/navigation";

import { styled } from "@mui/material/styles";

const CoverLink = styled(Link)(({ theme }) => ({
  position: "absolute",
  inset: 0,
  zIndex: 1,

  "&:focus-visible": {
    outline: `2px solid ${theme.vars.palette.primary.main}`,
    outlineOffset: "-2px",
  },
}));

interface MediaCoverProps
  extends Omit<ComponentPropsWithRef<typeof Link>, "as" | "href"> {
  href: string;
  label: string;
}

const MediaCover = ({ href, label, ...props }: MediaCoverProps) => (
  <CoverLink
    aria-label={label}
    draggable={false}
    href={href}
    {...(!href.startsWith("/") && {
      rel: "noopener noreferrer",
      target: "_blank",
    })}
    {...props}
  />
);

export default MediaCover;
