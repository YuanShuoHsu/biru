"use client";

import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { useSnackbar } from "notistack";
import { useForm, useWatch } from "react-hook-form";
import { useSWRConfig } from "swr";

import {
  type SharedCartForm,
  type SharedCartFormAction,
  getMemberNickname,
  useSharedCartFormSchema,
} from "./definitions";

import FormBox from "@/components/FormBox";
import SharedCartAvatar from "@/components/SharedCartAvatar";

import { API_ORDER_MODE } from "@/constants/orderMode";
import { SHARED_CART_ANIMAL_EMOJI } from "@/constants/sharedCarts";

import { zodResolver } from "@hookform/resolvers/zod";

import { sharedCartKey } from "@/hooks/useSharedCart";
import { useSession } from "@/hooks/useSession";

import {
  FormControl,
  FormHelperText,
  FormLabel,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  toggleButtonClasses,
  toggleButtonGroupClasses,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { RouteParams } from "@/types/routeParams";
import type {
  CreateSharedCartDto,
  JoinSharedCartDto,
  SharedCartAvatar as SharedCartAvatarValue,
  SharedCartProfileDto,
  SharedCartResponse,
} from "@/types/sharedCarts";

import { getDisplayName } from "@/utils/auth";
import { getErrorMessage } from "@/utils/errors";
import { type FetchError, sendRequest } from "@/utils/fetcher";

const StyledFormControl = styled(FormControl)(({ theme }) => ({
  gap: theme.spacing(1),
}));

// https://mui.com/material-ui/react-toggle-button/#customization
const StyledToggleButtonGroup = styled(ToggleButtonGroup)(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(1),
  gridTemplateColumns: `repeat(auto-fill, minmax(${theme.spacing(6)}, 1fr))`,

  [`& .${toggleButtonGroupClasses.grouped}`]: {
    margin: 0,
    border: `1px solid ${theme.vars.palette.divider}`,
    borderRadius: theme.vars.shape.borderRadius,

    [`&.${toggleButtonClasses.selected}`]: {
      borderColor: theme.vars.palette.primary.main,
      boxShadow: `inset 0 0 0 1px ${theme.vars.palette.primary.main}`,
    },
  },
}));

export const sharedCartFormId = (action: SharedCartFormAction) =>
  `${action}-shared-cart-form`;

interface SharedCartFormProps {
  action: SharedCartFormAction;
  defaultValues?: Partial<SharedCartForm>;
}

const SharedCartForm = ({ action, defaultValues }: SharedCartFormProps) => {
  const join = action === "join";
  const isProfile = action === "profile";

  const session = useSession();
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const { mode, organizationSlug } =
    useParams<RouteParams<"mode" | "organizationSlug">>();

  const { mutate } = useSWRConfig();

  const { enqueueSnackbar } = useSnackbar();

  const tOrder = useTranslations("order");

  const sharedCartFormSchema = useSharedCartFormSchema(action);

  const {
    control,
    formState: { dirtyFields, errors },
    handleSubmit,
    register,
    setError,
    setValue,
  } = useForm<SharedCartForm>({
    defaultValues: {
      avatar: session ? "member" : "",
      nickname: getMemberNickname(session?.user),
      code: "",
      ...defaultValues,
    },
    resolver: zodResolver(sharedCartFormSchema),
  });

  const avatar = useWatch({ control, name: "avatar" });

  const onSubmit = handleSubmit(async ({ avatar, nickname, code }) => {
    const profile: SharedCartProfileDto = {
      ...(avatar && { avatar }),
      ...((dirtyFields.nickname || !nickname) && {
        nickname: nickname || null,
      }),
    };
    const body: CreateSharedCartDto = {
      ...profile,
      mode: API_ORDER_MODE[mode],
    };

    setDialog({ confirmLoading: true });

    try {
      const key = sharedCartKey(organizationSlug);
      const sharedCart = await (isProfile
        ? sendRequest<SharedCartResponse, SharedCartProfileDto>({
            method: "PATCH",
          })(`${key}/me`, { arg: profile })
        : sendRequest<
            SharedCartResponse,
            CreateSharedCartDto | JoinSharedCartDto
          >()(
            `/api/organizations/${organizationSlug}/shared-carts${join ? "/join" : ""}`,
            { arg: join ? { ...body, code } : body },
          ));

      await mutate(key, sharedCart, { revalidate: false });

      closeDialog();

      enqueueSnackbar(
        isProfile
          ? tOrder("sharedCart.profile.success", {
              nickname: sharedCart.me.nickname,
            })
          : join
            ? tOrder(
                sharedCart.me.status === "active" && sharedCart.code === code
                  ? "sharedCart.join.joined"
                  : "sharedCart.join.requested",
                { code },
              )
            : tOrder("sharedCart.create.success", {
                code: sharedCart.code ?? "",
              }),
        { variant: "success" },
      );
    } catch (error) {
      if (isProfile) void mutate(sharedCartKey(organizationSlug));

      if ((error as FetchError).info?.code === "sharedCartCodeNotFound")
        setError("code", { message: getErrorMessage(error) });
      else enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    } finally {
      setDialog({ confirmLoading: false });
    }
  });

  const avatarOptions: SharedCartAvatarValue[] = [
    ...(session ? (["member"] as const) : []),
    ...(Object.keys(SHARED_CART_ANIMAL_EMOJI) as SharedCartAvatarValue[]),
  ];

  return (
    <FormBox id={sharedCartFormId(action)} onSubmit={onSubmit}>
      {join && (
        <TextField
          error={!!errors.code}
          helperText={errors.code?.message || tOrder("sharedCart.code.hint")}
          label={tOrder("sharedCart.code.label")}
          required
          slotProps={{ htmlInput: { inputMode: "numeric", maxLength: 4 } }}
          {...register("code")}
        />
      )}
      <StyledFormControl error={!!errors.avatar}>
        <FormLabel>{tOrder("sharedCart.avatar.label")}</FormLabel>
        <StyledToggleButtonGroup
          color="primary"
          exclusive
          onChange={(_, next: SharedCartForm["avatar"] | null) => {
            if (next || !session)
              setValue("avatar", next ?? "", { shouldDirty: true });
          }}
          value={avatar}
        >
          {avatarOptions.map((option) => {
            const label =
              option === "member"
                ? tOrder("sharedCart.avatar.member")
                : tOrder(`sharedCart.avatars.${option}`);

            return (
              <ToggleButton
                aria-label={label}
                key={option}
                size="small"
                value={option}
              >
                <SharedCartAvatar
                  avatar={option}
                  image={session?.user.image}
                  nickname={
                    option === "member" ? getDisplayName(session?.user) : label
                  }
                />
              </ToggleButton>
            );
          })}
        </StyledToggleButtonGroup>
        {errors.avatar ? (
          <FormHelperText>{errors.avatar.message}</FormHelperText>
        ) : (
          !session &&
          !isProfile && (
            <FormHelperText>{tOrder("sharedCart.avatar.hint")}</FormHelperText>
          )
        )}
      </StyledFormControl>
      <TextField
        error={!!errors.nickname}
        helperText={
          errors.nickname?.message ||
          tOrder("sharedCart.nickname.hint", {
            animal: tOrder(
              `sharedCart.avatars.${avatar && avatar !== "member" ? avatar : "fox"}`,
            ),
          })
        }
        label={tOrder("sharedCart.nickname.label")}
        {...register("nickname")}
      />
    </FormBox>
  );
};

export default SharedCartForm;
