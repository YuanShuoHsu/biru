"use client";

import {
  Box,
  type BoxProps,
  Divider,
  Link as MuiLink,
  Paper,
  Stack,
  Typography,
  type TypographyProps,
} from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledBox = styled(Box)<BoxProps>(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(2),
}));

const BoldTypography = styled(Typography)<TypographyProps>({
  fontWeight: "bold",
});

const StyledPaper = styled(Paper)(({ theme }) => ({
  padding: theme.spacing(2),
}));

const HeadingTypography = styled(Typography)<TypographyProps>({
  fontWeight: "bold",
  scrollMarginTop: 24,
});

const BulletList = styled("ul")(({ theme }) => ({
  listStyle: "disc",
  margin: 0,
  paddingLeft: theme.spacing(2.5),
  ...theme.typography.body2,
  color: theme.vars.palette.text.secondary,

  "& li": {
    marginTop: theme.spacing(0.75),
  },
}));

interface LegalSection {
  heading: string;
  id: string;
  items?: string[];
  paragraphs: string[];
}

interface LegalDocumentProps {
  contact: string;
  intro: string;
  lastUpdated: string;
  sections: LegalSection[];
  title: string;
  tocTitle: string;
}

const LegalDocument = ({
  contact,
  intro,
  lastUpdated,
  sections,
  title,
  tocTitle,
}: LegalDocumentProps) => (
  <StyledBox component="section">
    <BoldTypography component="h1" variant="h4">
      {title}
    </BoldTypography>
    <Typography color="textSecondary" variant="body2">
      {lastUpdated}
    </Typography>
    <Typography color="textSecondary" variant="body2">
      {intro}
    </Typography>
    <StyledPaper variant="outlined">
      <Stack spacing={1}>
        <BoldTypography variant="subtitle2">{tocTitle}</BoldTypography>
        <Stack spacing={1}>
          {sections.map(({ heading, id }) => (
            <MuiLink
              color="textSecondary"
              href={`#${id}`}
              key={id}
              underline="hover"
              variant="body2"
            >
              {heading}
            </MuiLink>
          ))}
        </Stack>
      </Stack>
    </StyledPaper>
    <Stack divider={<Divider />} spacing={3}>
      {sections.map(({ heading, id, items, paragraphs }) => (
        <Stack key={id} spacing={1}>
          <HeadingTypography
            color="primary"
            component="h2"
            id={id}
            variant="h6"
          >
            {heading}
          </HeadingTypography>
          {paragraphs.map((paragraph) => (
            <Typography color="textSecondary" key={paragraph} variant="body2">
              {paragraph}
            </Typography>
          ))}
          {items && (
            <BulletList>
              {items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </BulletList>
          )}
        </Stack>
      ))}
    </Stack>
    <Typography color="textSecondary" variant="body2">
      {contact}
    </Typography>
  </StyledBox>
);

export default LegalDocument;
