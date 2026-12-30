import { Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

const SectionsStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
}));

const LinesStack = styled(Stack, {
  shouldForwardProp: (prop) => prop !== "dense",
})<{ dense: boolean }>(({ dense, theme }) => ({
  gap: dense ? 0 : theme.spacing(0.5),
}));

const HeadingTypography = styled(Typography)({
  fontWeight: "bold",
  overflowWrap: "anywhere",
}) as typeof Typography;

const LineTypography = styled(Typography, {
  shouldForwardProp: (prop) => prop !== "bulleted",
})<{ bulleted: boolean }>({
  overflowWrap: "anywhere",

  variants: [
    {
      props: { bulleted: true },
      style: {
        paddingLeft: "1em",
        textIndent: "-1em",
      },
    },
  ],
});

interface DiningRulesProps {
  dense?: boolean;
  sections: string[];
}

const DiningRules = ({ dense = false, sections }: DiningRulesProps) => (
  <SectionsStack>
    {sections.map((section, sectionIndex) => (
      <LinesStack dense={dense} key={sectionIndex}>
        {section.split("\n").map((line, lineIndex) =>
          /^【.+】\s*$/.test(line) ? (
            <HeadingTypography
              component="h3"
              key={lineIndex}
              variant="subtitle2"
            >
              {line}
            </HeadingTypography>
          ) : (
            <LineTypography
              bulleted={line.startsWith("・")}
              color={
                dense && line.startsWith("・") ? "textPrimary" : "textSecondary"
              }
              key={lineIndex}
              variant="body2"
            >
              {line}
            </LineTypography>
          ),
        )}
      </LinesStack>
    ))}
  </SectionsStack>
);

export default DiningRules;
