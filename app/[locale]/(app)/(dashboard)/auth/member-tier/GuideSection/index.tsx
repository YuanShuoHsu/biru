"use client";

import { Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

const LabelTypography = styled(Typography)({
  fontWeight: "bold",
});

interface GuideSectionProps {
  children?: React.ReactNode;
  description?: string;
  label: string;
}

const GuideSection = ({ children, description, label }: GuideSectionProps) => (
  <StyledStack>
    <LabelTypography variant="subtitle2">{label}</LabelTypography>
    {description && <Typography variant="body2">{description}</Typography>}
    {children}
  </StyledStack>
);

export default GuideSection;
