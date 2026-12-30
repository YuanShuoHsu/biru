import { useTranslations } from "next-intl";

import { ConfirmationNumber, HowToReg } from "@mui/icons-material";
import { List, ListItem, ListItemIcon, ListItemText } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledList = styled(List)(({ theme }) => ({
  columnGap: theme.spacing(2),
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))",
}));

const StyledListItemIcon = styled(ListItemIcon)(({ theme }) => ({
  minWidth: theme.spacing(5),
}));

interface WaitlistRejoinGuideProps {
  description: string;
}

const WaitlistRejoinGuide = ({ description }: WaitlistRejoinGuideProps) => {
  const tWaitlist = useTranslations("waitlist");

  return (
    <StyledList disablePadding>
      <ListItem alignItems="flex-start" disableGutters>
        <StyledListItemIcon>
          <HowToReg color="success" />
        </StyledListItemIcon>
        <ListItemText
          primary={tWaitlist("rejoin.keep")}
          secondary={description}
        />
      </ListItem>
      <ListItem alignItems="flex-start" disableGutters>
        <StyledListItemIcon>
          <ConfirmationNumber color="action" />
        </StyledListItemIcon>
        <ListItemText primary={tWaitlist("rejoin.retake")} />
      </ListItem>
    </StyledList>
  );
};

export default WaitlistRejoinGuide;
