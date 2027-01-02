import Image from "next/image";

import UnavailableImageBar from "@/components/UnavailableImageBar";

import { RestaurantMenu } from "@mui/icons-material";
import {
  Box,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Stack,
  Typography,
  type TypographyProps,
} from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledListItem = styled(ListItem)(({ onClick, theme }) => ({
  position: "relative",
  padding: theme.spacing(2),
  display: "flex",
  gap: theme.spacing(2),

  ...(onClick && {
    cursor: "pointer",
    transition: theme.transitions.create("background-color"),

    "&:hover": {
      backgroundColor: theme.vars.palette.action.hover,
    },
  }),
}));

const ContentStack = styled(Stack)(({ theme }) => ({
  width: "100%",
  gap: theme.spacing(2),
}));

const InfoStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
}));

const StyledListItemAvatar = styled(ListItemAvatar)({
  margin: 0,
  flex: 1,
  display: "flex",
  minWidth: 0,
});

const ImageBox = styled(Box)(({ theme }) => ({
  position: "relative",
  width: "100%",
  backgroundColor: theme.vars.palette.action.hover,
  borderRadius: theme.shape.borderRadius,
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  placeItems: "center",
  overflow: "hidden",

  "&::before": {
    content: '""',
    width: "100%",
    aspectRatio: "16/9",
  },

  "&::before, & > *": {
    gridArea: "1 / 1",
  },
}));

const StyledRestaurantMenu = styled(RestaurantMenu)(({ theme }) => ({
  fontSize: theme.spacing(4),
}));

const StyledListItemText = styled(ListItemText)({
  margin: 0,
  flex: 1,
  wordBreak: "break-word",
  whiteSpace: "pre-line",
});

const ControlsStack = styled(Stack, {
  shouldForwardProp: (prop) => prop !== "stacked",
})<{ stacked: boolean }>(({ stacked, theme }) => ({
  alignItems: stacked ? "stretch" : "center",
  gap: theme.spacing(2),

  "& > *": {
    flex: 1,
  },
}));

const StyledTypography = styled(Typography)<TypographyProps>({
  fontWeight: "bold",
});

interface CartLineProps {
  amount: React.ReactNode;
  amountColor?: TypographyProps["color"];
  children: React.ReactNode;
  imageUrl: string | null;
  name: string;
  onClick?: () => void;
  secondary: React.ReactNode;
  stacked?: boolean;
  unavailableLabel?: string;
}

const CartLine = ({
  amount,
  amountColor = "primary",
  children,
  imageUrl,
  name,
  onClick,
  secondary,
  stacked = false,
  unavailableLabel,
}: CartLineProps) => (
  <StyledListItem disablePadding onClick={onClick}>
    <ContentStack>
      <InfoStack direction="row">
        <StyledListItemAvatar>
          <ImageBox>
            {unavailableLabel && (
              <UnavailableImageBar title={unavailableLabel} />
            )}
            {imageUrl ? (
              <Image
                alt={name}
                draggable={false}
                fill
                sizes={stacked ? "104px" : "(min-width: 600px) 280px, 50vw"}
                src={imageUrl}
                style={{ objectFit: "cover" }}
              />
            ) : (
              <StyledRestaurantMenu color="disabled" />
            )}
          </ImageBox>
        </StyledListItemAvatar>
        <StyledListItemText
          primary={name}
          secondary={secondary}
          slotProps={{
            primary: { color: unavailableLabel ? "textSecondary" : undefined },
          }}
        />
      </InfoStack>
      <ControlsStack direction={stacked ? "column" : "row"} stacked={stacked}>
        <StyledTypography color={amountColor} component="span" variant="body2">
          {amount}
        </StyledTypography>
        <Box>{children}</Box>
      </ControlsStack>
    </ContentStack>
  </StyledListItem>
);

export default CartLine;
