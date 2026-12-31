import { useTranslations } from "next-intl";
import Image from "next/image";

import GradientBox from "@/components/GradientBox";
import SectionLabel from "@/components/SectionLabel";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import { RestaurantMenu } from "@mui/icons-material";
import {
  Box,
  type BoxProps,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Container,
  Grid,
  Stack,
  Typography,
  type TypographyProps,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import type { SignatureItem } from "@/utils/signatureItems";

const SectionBox = styled(Box)<BoxProps>(({ theme }) => ({
  backgroundColor: theme.vars.palette.background.paper,
}));

const StyledContainer = styled(Container)(({ theme }) => ({
  padding: theme.spacing(5, 2),
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(5),
}));

const HeaderStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

const StyledTypography = styled(Typography)<TypographyProps>({
  fontWeight: "bold",
  overflowWrap: "anywhere",
});

const StyledCard = styled(Card)({
  height: "100%",

  "& .MuiCardActionArea-root": {
    height: "100%",
    display: "flex",
    flexDirection: "column",
    alignItems: "stretch",
    justifyContent: "flex-start",
  },
});

const ImageBox = styled(Box)(({ theme }) => ({
  position: "relative",
  width: "100%",
  aspectRatio: "4/3",
  backgroundColor: theme.vars.palette.action.hover,
}));

const StyledCardContent = styled(CardContent)(({ theme }) => ({
  flex: 1,
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(1),
}));

const DescriptionTypography = styled(Typography)({
  flex: 1,
  display: "-webkit-box",
  WebkitLineClamp: 2,
  WebkitBoxOrient: "vertical",
  overflow: "hidden",
});

const StyledButton = styled(Button)({
  alignSelf: "center",
});

interface SignatureItemsProps {
  items: SignatureItem[];
  menuHref: string;
}

const SignatureItems = ({ items, menuHref }: SignatureItemsProps) => {
  const formatMoney = useFormatMoney();

  const tHomeSignatureItems = useTranslations("home.signatureItems");

  return (
    <SectionBox component="section">
      <StyledContainer disableGutters maxWidth="lg">
        <HeaderStack>
          <SectionLabel variant="body2">
            {tHomeSignatureItems("subtitle")}
          </SectionLabel>
          <StyledTypography component="h2" variant="h5">
            {tHomeSignatureItems("titlePrefix")}
            <GradientBox component="span">
              {tHomeSignatureItems("titleHighlight")}
            </GradientBox>
          </StyledTypography>
        </HeaderStack>
        <Grid container spacing={2}>
          {items.map(
            ({ description, id, imageUrl, name, price, priceCurrency }) => (
              <Grid key={id} size={{ xs: 6, md: 3 }}>
                <StyledCard variant="outlined">
                  <CardActionArea href={menuHref}>
                    <ImageBox>
                      {imageUrl && (
                        <Image
                          alt=""
                          fill
                          sizes="(min-width: 900px) 25vw, 50vw"
                          src={imageUrl}
                          style={{ objectFit: "cover" }}
                        />
                      )}
                    </ImageBox>
                    <StyledCardContent>
                      <StyledTypography component="h3" variant="subtitle1">
                        {name}
                      </StyledTypography>
                      {description && (
                        <DescriptionTypography
                          color="textSecondary"
                          variant="body2"
                        >
                          {description}
                        </DescriptionTypography>
                      )}
                      <StyledTypography color="primary" variant="subtitle2">
                        {formatMoney(Number(price), priceCurrency)}
                      </StyledTypography>
                    </StyledCardContent>
                  </CardActionArea>
                </StyledCard>
              </Grid>
            ),
          )}
        </Grid>
        <StyledButton
          href={menuHref}
          startIcon={<RestaurantMenu />}
          variant="outlined"
        >
          {tHomeSignatureItems("viewMenu")}
        </StyledButton>
      </StyledContainer>
    </SectionBox>
  );
};

export default SignatureItems;
