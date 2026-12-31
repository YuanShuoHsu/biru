import Image from "next/image";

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
  aspectRatio: "16/9",
  minWidth: 0,
});

const ImageBox = styled(Box)(({ theme }) => ({
  position: "relative",
  width: "100%",
  height: "100%",
  backgroundColor: theme.vars.palette.action.hover,
  borderRadius: theme.shape.borderRadius,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  overflow: "hidden",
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
  overlay?: React.ReactNode;
  secondary: React.ReactNode;
  stacked?: boolean;
}

const CartLine = ({
  amount,
  amountColor = "primary",
  children,
  imageUrl,
  name,
  onClick,
  overlay,
  secondary,
  stacked = false,
}: CartLineProps) => (
  <StyledListItem disablePadding onClick={onClick}>
    {overlay}
    <ContentStack>
      <InfoStack direction="row">
        <StyledListItemAvatar>
          <ImageBox>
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
        <StyledListItemText primary={name} secondary={secondary} />
      </InfoStack>
      <ControlsStack direction={stacked ? "column" : "row"} stacked={stacked}>
        <StyledTypography color={amountColor} component="span" variant="body2">
          {amount}
        </StyledTypography>
        {children}
      </ControlsStack>
    </ContentStack>
  </StyledListItem>
);

export default CartLine;
