import { Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

const SectionsStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
}));

const LinesStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(0.5),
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
  description: string;
}

const DiningRules = ({ description }: DiningRulesProps) => (
  <SectionsStack>
    {description
      .trim()
      .split(/\n\s*\n/)
      .map((section, sectionIndex) => (
        <LinesStack key={sectionIndex}>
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
                color="textSecondary"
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
