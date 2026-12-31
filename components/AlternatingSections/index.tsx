import { Children, Fragment } from "react";

import { Box, Divider } from "@mui/material";
import { styled } from "@mui/material/styles";

const SectionBox = styled(Box, {
  shouldForwardProp: (prop) => prop !== "raised",
})<{ raised: boolean }>(({ raised, theme }) => ({
  backgroundColor: raised
    ? theme.vars.palette.background.paper
    : theme.vars.palette.background.default,
}));

interface AlternatingSectionsProps {
  children: React.ReactNode;
}

const AlternatingSections = ({ children }: AlternatingSectionsProps) => {
  const sections = Children.toArray(children);

  // 頁尾固定是 paper，所以由下往上交錯；由上往下數，區塊數為偶數時最後一區會和頁尾同色
  return sections.map((section, index) => (
    <Fragment key={index}>
      <SectionBox raised={(sections.length - index) % 2 === 0}>
        {section}
      </SectionBox>
      <Divider />
    </Fragment>
  ));
};

export default AlternatingSections;
