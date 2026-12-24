"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useOptimistic, useTransition } from "react";

import ErrorAlert from "@/components/ErrorAlert";
import {
  StyledCardContent,
  StyledCardHeader,
  StyledListItem,
} from "@/components/FormCard";
import PaginationActions, {
  StyledTablePagination,
} from "@/components/PaginationActions";

import { getPageSizeOptions } from "@/constants/pagination";

import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useRoutes } from "@/hooks/useRoutes";

import { usePathname, useRouter } from "@/i18n/navigation";

import {
  Celebration,
  Edit,
  EmojiEvents,
  Login,
  Person,
} from "@mui/icons-material";
import {
  Alert,
  Avatar,
  Button,
  Card,
  List,
  ListItemAvatar,
  ListItemText,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { leaderboardBoardValues, leaderboardScopeValues } from "@/types/api";
import type {
  Leaderboard,
  LeaderboardBoard,
  LeaderboardMilestone,
  LeaderboardScope,
  MyCustomerSerial,
  MyLeaderboardRank,
} from "@/types/leaderboards";
import type { OrganizationResponse } from "@/types/organizations";

const LEADERBOARD_CURRENCY = "TWD";

const StyledStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
  marginBottom: "auto",
}));

const FilterStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  gap: theme.spacing(2),
}));

const StyledTextField = styled(TextField)(({ theme }) => ({
  [theme.breakpoints.up("sm")]: {
    width: theme.spacing(20),
  },
}));

const StyledTypography = styled(Typography)({
  fontWeight: "bold",
});

const ResultsStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
  transition: theme.transitions.create("opacity"),

  "&[aria-busy='true']": {
    opacity: theme.vars.palette.action.disabledOpacity,
    pointerEvents: "none",
  },
}));

const RankListItem = styled(StyledListItem)({
  paddingRight: 0,
});

const NameListItemText = styled(ListItemText)({
  overflowWrap: "anywhere",
});

const StyledAlert = styled(Alert)({
  "& .MuiAlert-action": {
    flexShrink: 0,
  },
});

const StyledAvatar = styled(Avatar)(({ theme }) => ({
  backgroundColor: theme.vars.palette.primary.main,
}));

interface LeaderboardsProps {
  board: LeaderboardBoard;
  isSignedIn: boolean;
  leaderboard: Leaderboard;
  milestones?: LeaderboardMilestone[];
  milestonesFailed: boolean;
  mine?: { ranks: MyLeaderboardRank[]; serials: MyCustomerSerial[] };
  mineFailed: boolean;
  months: string[];
  organizationSlug: string;
  organizations: OrganizationResponse[];
  page: number;
  pageSize: number;
  period: string;
  scope: LeaderboardScope;
}

const Leaderboards = ({
  board,
  isSignedIn,
  leaderboard,
  milestones,
  milestonesFailed,
  mine,
  mineFailed,
  months,
  organizationSlug,
  organizations,
  page,
  pageSize,
  period,
  scope,
}: LeaderboardsProps) => {
  const format = useFormatter();

  const formatMoney = useFormatMoney();

  const pathname = usePathname();

  const router = useRouter();

  const navItem = useRoutes();

  const tAuth = useTranslations("auth");
  const tCommon = useTranslations("common");
  const tLeaderboards = useTranslations("leaderboards");

  const [isPending, startTransition] = useTransition();

  // https://react.dev/reference/react/useOptimistic
  const [filters, setFilters] = useOptimistic({
    board,
    organizationSlug,
    page: String(page),
    pageSize: String(pageSize),
    period,
    scope,
  });

  const replaceQuery = (changes: Partial<typeof filters>) => {
    const nextFilters = { ...filters, page: "1", ...changes };

    startTransition(() => {
      setFilters(nextFilters);
      router.replace(`${pathname}?${new URLSearchParams(nextFilters)}`);
    });
  };

  const formatValue = (entryBoard: LeaderboardBoard, value: number) =>
    entryBoard === "spending"
      ? formatMoney(value, LEADERBOARD_CURRENCY)
      : tLeaderboards("days", { count: value });

  const selects = [
    {
      label: tLeaderboards("filter.board"),
      name: "board",
      options: leaderboardBoardValues.map((value) => ({
        label: tLeaderboards(`board.${value}`),
        value,
      })),
      value: filters.board,
    },
    {
      label: tLeaderboards("filter.scope"),
      name: "scope",
      options: leaderboardScopeValues.map((value) => ({
        label: tLeaderboards(`scope.${value}`),
        value,
      })),
      value: filters.scope,
    },
    ...(filters.scope === "store"
      ? [
          {
            label: tLeaderboards("filter.organizationSlug"),
            name: "organizationSlug",
            options: organizations.map(({ name, slug }) => ({
              label: name,
              value: slug,
            })),
            value: filters.organizationSlug,
          },
        ]
      : []),
    {
      label: tLeaderboards("filter.period"),
      name: "period",
      options: [
        ...months.map((month) => ({
          label: format.dateTime(new Date(`${month}-01T00:00:00+08:00`), {
            month: "long",
            year: "numeric",
          }),
          value: month,
        })),
        { label: tLeaderboards("period.all"), value: "all" },
      ],
      value: filters.period,
    },
  ];

  return (
    <StyledStack>
      <FilterStack direction="row">
        {selects.map(({ label, name, options, value }) => (
          <StyledTextField
            fullWidth
            key={name}
            label={label}
            name={name}
            onChange={(event) => replaceQuery({ [name]: event.target.value })}
            select
            size="small"
            value={value}
          >
            {options.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </StyledTextField>
        ))}
      </FilterStack>
      <ResultsStack aria-busy={isPending}>
        {!isSignedIn && (
          <StyledAlert
            action={
              <Button
                color="inherit"
                href={navItem("/auth/sign-in").to ?? "/auth/sign-in"}
                size="small"
                startIcon={<Login />}
              >
                {navItem("/auth/sign-in").label}
              </Button>
            }
            role="status"
            severity="info"
          >
            {tLeaderboards("mine.signIn")}
          </StyledAlert>
        )}
        {mineFailed && <ErrorAlert />}
        {mine && (
          <Card variant="outlined">
            <StyledCardHeader
              action={
                <Button
                  href={navItem("/auth/settings").to ?? "/auth/settings"}
                  size="small"
                  startIcon={<Edit />}
                >
                  {tAuth("settings.leaderboard.edit")}
                </Button>
              }
              title={
                <StyledTypography color="primary" variant="h6">
                  {tLeaderboards("mine.label")}
                </StyledTypography>
              }
            />
            <StyledCardContent>
              <List disablePadding>
                {mine.ranks.map((myRank) => (
                  <RankListItem
                    disableGutters
                    key={myRank.board}
                    secondaryAction={
                      <StyledTypography color="primary" variant="subtitle1">
                        {myRank.rank === null
                          ? tLeaderboards("mine.unranked")
                          : tLeaderboards("rank", { rank: myRank.rank })}
                      </StyledTypography>
                    }
                  >
                    <ListItemAvatar>
                      <StyledAvatar>
                        <Person fontSize="small" />
                      </StyledAvatar>
                    </ListItemAvatar>
                    <NameListItemText
                      primary={tLeaderboards(`board.${myRank.board}`)}
                      secondary={[
                        formatValue(myRank.board, myRank.value),
                        tLeaderboards("mine.total", { total: myRank.total }),
                      ].join(tCommon("middleDot"))}
                    />
                  </RankListItem>
                ))}
              </List>
            </StyledCardContent>
          </Card>
        )}
        {mine && (
          <Card variant="outlined">
            <StyledCardHeader
              title={
                <StyledTypography color="primary" variant="h6">
                  {tLeaderboards("mySerials.label")}
                </StyledTypography>
              }
            />
            <StyledCardContent>
              {mine.serials.length === 0 ? (
                <Typography color="textSecondary" variant="body2">
                  {tLeaderboards("mySerials.empty")}
                </Typography>
              ) : (
                <List disablePadding>
                  {mine.serials.map(({ issuedAt, organization, serial }) => (
                    <RankListItem
                      disableGutters
                      key={organization?.slug ?? "brand"}
                      secondaryAction={
                        <StyledTypography color="primary" variant="subtitle1">
                          {tLeaderboards("serial", { serial })}
                        </StyledTypography>
                      }
                    >
                      <NameListItemText
                        primary={
                          organization?.name ?? tLeaderboards("scope.brand")
                        }
                        secondary={format.dateTime(new Date(issuedAt), "date")}
                      />
                    </RankListItem>
                  ))}
                </List>
              )}
            </StyledCardContent>
          </Card>
        )}
        <Card variant="outlined">
          <StyledCardHeader
            title={
              <StyledTypography color="primary" variant="h6">
                {tLeaderboards(`board.${board}`)}
              </StyledTypography>
            }
          />
          <StyledCardContent>
            {leaderboard.total === 0 ? (
              <Typography color="textSecondary" variant="body2">
                {tLeaderboards("empty")}
              </Typography>
            ) : (
              <List disablePadding>
                {leaderboard.data.map((entry, index) => (
                  <RankListItem
                    disableGutters
                    key={index}
                    secondaryAction={
                      <StyledTypography color="primary" variant="subtitle1">
                        {formatValue(board, entry.value)}
                      </StyledTypography>
                    }
                  >
                    <ListItemAvatar>
                      <StyledAvatar alt="" src={entry.imageUrl ?? undefined}>
                        {entry.rank <= 3 ? (
                          <EmojiEvents fontSize="small" />
                        ) : (
                          entry.rank
                        )}
                      </StyledAvatar>
                    </ListItemAvatar>
                    <NameListItemText
                      primary={entry.name ?? tLeaderboards("anonymous")}
                      secondary={[
                        tLeaderboards("rank", { rank: entry.rank }),
                        ...(entry.serial === null
                          ? []
                          : [
                              tLeaderboards("serial", { serial: entry.serial }),
                            ]),
                      ].join(tCommon("middleDot"))}
                    />
                  </RankListItem>
                ))}
              </List>
            )}
            {leaderboard.total > 0 && (
              <StyledTablePagination
                ActionsComponent={PaginationActions}
                component="div"
                count={leaderboard.total}
                labelDisplayedRows={({ count, from, to }) =>
                  tCommon("pagination.labelDisplayedRows", { count, from, to })
                }
                labelRowsPerPage={tCommon("pagination.labelRowsPerPage")}
                onPageChange={(_event, newPage) =>
                  replaceQuery({ page: String(newPage + 1) })
                }
                onRowsPerPageChange={(event) =>
                  replaceQuery({ pageSize: event.target.value })
                }
                page={Number(filters.page) - 1}
                rowsPerPage={Number(filters.pageSize)}
                rowsPerPageOptions={getPageSizeOptions(pageSize)}
              />
            )}
          </StyledCardContent>
        </Card>
        {milestonesFailed && <ErrorAlert />}
        {milestones && (
          <Card variant="outlined">
            <StyledCardHeader
              title={
                <StyledTypography color="primary" variant="h6">
                  {tLeaderboards("milestones.label")}
                </StyledTypography>
              }
            />
            <StyledCardContent>
              {milestones.length === 0 ? (
                <Typography color="textSecondary" variant="body2">
                  {tLeaderboards("milestones.empty")}
                </Typography>
              ) : (
                <List disablePadding>
                  {milestones.map(({ imageUrl, name, reachedAt, serial }) => (
                    <RankListItem
                      disableGutters
                      key={serial}
                      secondaryAction={
                        <StyledTypography color="primary" variant="subtitle1">
                          {tLeaderboards("serial", { serial })}
                        </StyledTypography>
                      }
                    >
                      <ListItemAvatar>
                        <StyledAvatar alt="" src={imageUrl ?? undefined}>
                          <Celebration fontSize="small" />
                        </StyledAvatar>
                      </ListItemAvatar>
                      <NameListItemText
                        primary={name ?? tLeaderboards("anonymous")}
                        secondary={format.dateTime(new Date(reachedAt), "date")}
                      />
                    </RankListItem>
                  ))}
                </List>
              )}
            </StyledCardContent>
          </Card>
        )}
      </ResultsStack>
    </StyledStack>
  );
};

export default Leaderboards;
