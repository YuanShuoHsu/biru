import { SvgIcon, type SvgIconProps } from "@mui/material";

// 與紙本菜單（biru-api src/menus/menu-pdf.service.ts）相同的辣椒：果身、蒂頭、梗
const ChiliIcon = (props: SvgIconProps) => (
  <SvgIcon viewBox="0.5 0 16 16" {...props}>
    <path d="M12.6 4.6 C14.8 6.2 14.8 9.8 12.2 12.4 C9.6 15 5.4 15.8 1.8 14.6 C1.2 14.4 1.2 13.7 1.9 13.5 C5.2 12.5 7.9 10.5 9.3 7.4 C10.2 5.4 11.2 4 12.6 4.6 Z" />
    <path d="M9.6 5.6 C10.4 3.8 12.8 3.4 14.6 4.6 C13.6 5.4 12.8 5.8 12.2 6.8 C11.6 5.9 10.6 5.6 9.6 5.6 Z" />
    <path
      d="M12.2 4.8 C12.2 3 13.2 1.8 14.8 1.4"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth={1.4}
    />
  </SvgIcon>
);

export default ChiliIcon;
