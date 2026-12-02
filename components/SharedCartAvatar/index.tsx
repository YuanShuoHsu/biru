import { SHARED_CART_ANIMAL_EMOJI } from "@/constants/sharedCarts";

import { Avatar, type AvatarProps } from "@mui/material";

import type { SharedCartAvatar as SharedCartAvatarValue } from "@/types/sharedCarts";

interface SharedCartAvatarProps extends Omit<AvatarProps, "children" | "src"> {
  avatar: SharedCartAvatarValue;
  image?: string | null;
  nickname: string;
}

const SharedCartAvatar = ({
  avatar,
  image,
  nickname,
  ...props
}: SharedCartAvatarProps) => (
  <Avatar
    alt={nickname}
    src={(avatar === "member" && image) || undefined}
    {...props}
  >
    {avatar === "member" ? [...nickname][0] : SHARED_CART_ANIMAL_EMOJI[avatar]}
  </Avatar>
);

export default SharedCartAvatar;
