import { useTranslations } from "next-intl";
import { useTransition } from "react";

import SharedCartAvatar from "@/components/SharedCartAvatar";

import { useSharedCartAction } from "@/hooks/useSharedCartAction";

import {
  Button,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Stack,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import type { SharedCartRequest } from "@/types/sharedCarts";

const StyledListItem = styled(ListItem)(({ theme }) => ({
  gap: theme.spacing(1),
}));

const StyledListItemText = styled(ListItemText)({
  wordBreak: "break-word",
});

const ActionsStack = styled(Stack)(({ theme }) => ({
  flexShrink: 0,
  gap: theme.spacing(1),
}));

interface SharedCartRequestRowProps {
  locked: boolean;
  request: SharedCartRequest;
}

const SharedCartRequestRow = ({
  locked,
  request: { avatar, id, image, nickname },
}: SharedCartRequestRowProps) => {
  const { runAction } = useSharedCartAction();

  const [isPending, startTransition] = useTransition();

  const tOrder = useTranslations("order");

  return (
    <StyledListItem>
      <ListItemAvatar>
        <SharedCartAvatar avatar={avatar} image={image} nickname={nickname} />
      </ListItemAvatar>
      <StyledListItemText primary={nickname} />
      <ActionsStack direction="row">
        <Button
          disabled={isPending}
          onClick={() =>
            startTransition(() => runAction("DELETE", `requests/${id}`))
          }
          size="small"
        >
          {tOrder("sharedCart.requests.reject")}
        </Button>
        <Button
          disabled={isPending || locked}
          onClick={() =>
            startTransition(() => runAction("POST", `requests/${id}/approve`))
          }
          size="small"
          variant="contained"
        >
          {tOrder("sharedCart.requests.approve")}
        </Button>
      </ActionsStack>
    </StyledListItem>
  );
};

export default SharedCartRequestRow;
