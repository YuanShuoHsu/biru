"use client";

import { useTranslations } from "next-intl";

import { StyledCardHeader } from "@/components/FormCard";

import { useTablet } from "@/providers/tablet-provider";

import { CardGiftcard } from "@mui/icons-material";
import { Button, Card, cardHeaderClasses } from "@mui/material";
import { styled } from "@mui/material/styles";

const PlansCardHeader = styled(StyledCardHeader)(({ theme }) => ({
  paddingBottom: theme.spacing(2),

  [theme.breakpoints.down("sm")]: {
    paddingBlock: theme.spacing(1),

    [`& .${cardHeaderClasses.subheader}`]: {
      display: "none",
    },
  },
}));

interface PrepaidPlansCardProps {
  organizationSlug: string;
}

const PrepaidPlansCard = ({ organizationSlug }: PrepaidPlansCardProps) => {
  const tablet = useTablet();

  const tPrepaid = useTranslations("prepaid");

  if (tablet) return null;

  return (
    <Card variant="outlined">
      <PlansCardHeader
        action={
          <Button
            href={`/prepaid/${organizationSlug}`}
            size="small"
            variant="outlined"
          >
            {tPrepaid("viewPlans")}
          </Button>
        }
        avatar={<CardGiftcard color="primary" />}
        slotProps={{
          subheader: { variant: "caption" },
          title: { variant: "subtitle2" },
        }}
        subheader={tPrepaid("description")}
        title={tPrepaid("label")}
      />
    </Card>
  );
};

export default PrepaidPlansCard;
