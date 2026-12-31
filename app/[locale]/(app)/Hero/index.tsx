import { useTranslations } from "next-intl";

import GradientBox from "@/components/GradientBox";
import SectionLabel from "@/components/SectionLabel";
import StoreOpeningSignUpButton from "@/components/StoreOpeningSignUpButton";

import { ORDER_MODE } from "@/constants/orderMode";

import { useIsGuest } from "@/hooks/useIsGuest";
import { useStoreOpeningLabel } from "@/hooks/useStoreOpeningLabel";

import { LocalMall, ReceiptLong } from "@mui/icons-material";
import {
  Button,
  Chip,
  Container,
  type ContainerProps,
  Stack,
  Typography,
  type TypographyProps,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import type { OrganizationResponse } from "@/types/organizations";

const StyledContainer = styled(Container)<ContainerProps>(({ theme }) => ({
  padding: theme.spacing(5, 2),
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: theme.spacing(3),
}));

const CenteredStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(2),
}));

const LabelStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(1),
}));

const StyledTypography = styled(Typography)<TypographyProps>({
  fontWeight: "bold",
});

const ActionStack = styled(Stack)(({ theme }) => ({
  width: "100%",
  justifyContent: "center",
  gap: theme.spacing(1),

  [theme.breakpoints.up("sm")]: {
    width: "auto",
  },

  "&:empty": {
    display: "none",
  },
}));

interface HeroProps {
  isComingSoon: boolean;
  organizations: OrganizationResponse[];
}

const Hero = ({ isComingSoon, organizations }: HeroProps) => {
  const getOpeningLabel = useStoreOpeningLabel();
  const isGuest = useIsGuest();

  const tHomeHero = useTranslations("home.hero");
  const tStoreOpening = useTranslations("storeOpening");

  const [firstOpeningDate = null] = organizations
    .flatMap(({ openingDate }) => openingDate ?? [])
    .toSorted();

  return (
    <StyledContainer component="section" disableGutters maxWidth="lg">
      <CenteredStack>
        <LabelStack direction="row">
          <SectionLabel variant="body2">{tHomeHero("subtitle")}</SectionLabel>
          {isComingSoon && (
            <Chip
              color="info"
              label={getOpeningLabel({ openingDate: firstOpeningDate })}
              size="small"
            />
          )}
        </LabelStack>
        <StyledTypography align="center" component="h1" variant="h5">
          {tHomeHero("titleLine1")}
          <br />
          <GradientBox component="span">{tHomeHero("titleLine2")}</GradientBox>
        </StyledTypography>
        <Typography align="center" color="textSecondary" variant="body1">
          {tHomeHero(isComingSoon ? "comingSoonDescription" : "description")}
          {isComingSoon && isGuest && (
            <>
              <br />
              {tStoreOpening("signUpHint")}
            </>
          )}
        </Typography>
      </CenteredStack>
      <ActionStack direction={{ xs: "column", sm: "row" }}>
        {isComingSoon ? (
          <StoreOpeningSignUpButton size="medium" />
        ) : (
          <>
            <Button
              href={`/order/${ORDER_MODE.Pickup}`}
              startIcon={<LocalMall />}
              variant="contained"
            >
              {tHomeHero("pickup")}
            </Button>
            <Button
              href="/order-board"
              startIcon={<ReceiptLong />}
              variant="outlined"
            >
              {tHomeHero("orderBoard")}
            </Button>
          </>
        )}
      </ActionStack>
    </StyledContainer>
  );
};

export default Hero;
