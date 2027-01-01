"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useId, useOptimistic, useTransition } from "react";

import { type LeaderboardTab, leaderboardTabValues } from "./constants";

import ErrorAlert from "@/components/ErrorAlert";
import { StyledCardContent, StyledCardHeader } from "@/components/FormCard";
import LeaderboardList, {
  NameListItemText,
  RankAvatar,
  RankListItem,
  RankTypography,
} from "@/components/LeaderboardList";
import OrganizationOption from "@/components/OrganizationOption";
import OrganizationValue from "@/components/OrganizationValue";
import PaginationActions, {
  StyledTablePagination,
} from "@/components/PaginationActions";

import { getPageSizeOptions } from "@/constants/pagination";

import { useFormatLeaderboardValue } from "@/hooks/useFormatLeaderboardValue";
import { useRoutes } from "@/hooks/useRoutes";

import { usePathname, useRouter } from "@/i18n/navigation";

import { Celebration, Edit, Login, Person } from "@mui/icons-material";
import {
  Alert,
  Button,
  Card,
  List,
  ListItemAvatar,
  MenuItem,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { leaderboardScopeValues } from "@/types/api";
import type {
  Leaderboard,
  LeaderboardMilestone,
  LeaderboardScope,
  MyLeaderboardRank,
} from "@/types/leaderboards";
import type { OrganizationResponse } from "@/types/organizations";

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
    width: theme.spacing(30),
  },
}));

const ResultsStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
  transition: theme.transitions.create("opacity"),

  "&[aria-busy='true']": {
    opacity: theme.vars.palette.action.disabledOpacity,
    pointerEvents: "none",
  },
}));

const StyledAlert = styled(Alert)({
  "& .MuiAlert-action": {
    flexShrink: 0,
  },
});

interface LeaderboardSelect {
  label: string;
  name: string;
  options: {
    label: string;
    organization?: OrganizationResponse;
    value: string;
  }[];
  value: string;
}

interface LeaderboardsProps {
  board: LeaderboardTab;
  isSignedIn: boolean;
  leaderboard?: Leaderboard;
  milestones?: LeaderboardMilestone[];
  months: string[];
  myRank?: MyLeaderboardRank;
  myRankFailed: boolean;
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
  months,
  myRank,
  myRankFailed,
  organizationSlug,
  organizations,
  page,
  pageSize,
  period,
  scope,
}: LeaderboardsProps) => {
  const format = useFormatter();

  const formatValue = useFormatLeaderboardValue();

  const pathname = usePathname();

  const router = useRouter();

  const navItem = useRoutes();

  const panelId = useId();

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

  const selects: LeaderboardSelect[] = [
    ...(filters.board === "game" || !organizations.length
      ? []
      : [
          {
            label: tLeaderboards("filter.scope"),
            name: "scope",
            options: leaderboardScopeValues.map((value) => ({
              label: tLeaderboards(`scope.${value}`),
              value,
            })),
            value: filters.scope,
          },
        ]),
    ...(filters.board !== "game" && filters.scope === "store"
      ? [
          {
            label: tLeaderboards("filter.organizationSlug"),
            name: "organizationSlug",
            options: organizations.map((organization) => ({
              label: organization.name,
              organization,
              value: organization.slug,
            })),
            value: filters.organizationSlug,
          },
        ]
      : []),
    ...(filters.board === "milestones"
      ? []
      : [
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
        ]),
  ];

  return (
    <StyledStack>
      {/* https://mui.com/material-ui/react-tabs/#accessibility */}
      <Tabs
        aria-label={tLeaderboards("filter.board")}
        onChange={(_event, value: LeaderboardTab) =>
          replaceQuery({ board: value })
        }
        scrollButtons="auto"
        value={filters.board}
        variant="scrollable"
      >
        {leaderboardTabValues.map((value) => (
          <Tab
            aria-controls={panelId}
            id={`${panelId}-${value}`}
            key={value}
            label={
              value === "milestones"
                ? tLeaderboards("milestones.label")
                : tLeaderboards(`board.${value}`)
            }
            value={value}
          />
        ))}
      </Tabs>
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
            slotProps={{
              select: {
                renderValue: () => {
                  const option = options.find((item) => item.value === value);

                  return option?.organization ? (
                    <OrganizationValue organization={option.organization} />
                  ) : (
                    option?.label
                  );
                },
              },
            }}
            value={value}
          >
            {options.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.organization ? (
                  <OrganizationOption organization={option.organization} />
                ) : (
                  option.label
                )}
              </MenuItem>
            ))}
          </StyledTextField>
        ))}
      </FilterStack>
      <ResultsStack
        aria-busy={isPending}
        aria-labelledby={`${panelId}-${filters.board}`}
        id={panelId}
        role="tabpanel"
        tabIndex={0}
      >
        {leaderboard && !isSignedIn && (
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
        {myRankFailed && <ErrorAlert />}
        {myRank && (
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
                <RankTypography color="primary" variant="h6">
                  {tLeaderboards("mine.label")}
                </RankTypography>
              }
            />
            <StyledCardContent>
              <List disablePadding>
                <RankListItem
                  disableGutters
                  secondaryAction={
                    <RankTypography color="primary" variant="subtitle1">
                      {myRank.rank === null
                        ? tLeaderboards("mine.unranked")
                        : tLeaderboards("rank", { rank: myRank.rank })}
                    </RankTypography>
                  }
                >
                  <ListItemAvatar>
                    <RankAvatar>
                      <Person fontSize="small" />
                    </RankAvatar>
                  </ListItemAvatar>
                  <NameListItemText
                    primary={formatValue(
                      myRank.board,
                      myRank.value,
                      myRank.currency,
                    )}
                    secondary={tLeaderboards("mine.total", {
                      total: myRank.total,
                    })}
                  />
                </RankListItem>
              </List>
            </StyledCardContent>
          </Card>
        )}
        {leaderboard && (
          <Card variant="outlined">
            <StyledCardHeader
              title={
                <RankTypography color="primary" variant="h6">
                  {tLeaderboards(`board.${leaderboard.board}`)}
                </RankTypography>
              }
            />
            <StyledCardContent>
              {leaderboard.board === "game" && (
                <Typography color="textSecondary" variant="body2">
                  {tLeaderboards("gameHint")}
                </Typography>
              )}
              <LeaderboardList leaderboard={leaderboard} />
              {leaderboard.total > 0 && (
                <StyledTablePagination
                  ActionsComponent={PaginationActions}
                  component="div"
                  count={leaderboard.total}
                  labelDisplayedRows={({ count, from, to }) =>
                    tCommon("pagination.labelDisplayedRows", {
                      count,
                      from,
                      to,
                    })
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
        )}
        {milestones && (
          <Card variant="outlined">
            <StyledCardHeader
              title={
                <RankTypography color="primary" variant="h6">
                  {tLeaderboards("milestones.label")}
                </RankTypography>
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
                        <RankTypography color="primary" variant="subtitle1">
                          {tLeaderboards("serial", { serial })}
                        </RankTypography>
                      }
                    >
                      <ListItemAvatar>
                        <RankAvatar alt="" src={imageUrl ?? undefined}>
                          <Celebration fontSize="small" />
                        </RankAvatar>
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
