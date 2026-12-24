import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import Leaderboards from ".";

import ErrorAlert from "@/components/ErrorAlert";

import { resolvePagination } from "@/constants/pagination";
import { PLATFORM_TIMEZONE } from "@/constants/timezone";

import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

import { leaderboardBoardValues, leaderboardScopeValues } from "@/types/api";
import type {
  Leaderboard,
  LeaderboardBoard,
  LeaderboardMilestone,
  LeaderboardScope,
  MyCustomerSerial,
  MyLeaderboardRank,
} from "@/types/leaderboards";

import { clientIpHeaders } from "@/utils/clientIp";
import { fetcher, settle } from "@/utils/fetcher";
import { getOrganizations } from "@/utils/organizations";
import { getSession } from "@/utils/session";

const MONTH_OPTION_COUNT = 12;

const pick = <T extends string>(
  values: readonly T[],
  raw: string | string[] | undefined,
) => values.find((value) => value === raw) ?? values[0];

const getMonths = async () => {
  await io();

  const [year, month] = new Intl.DateTimeFormat("en-CA", {
    month: "2-digit",
    timeZone: PLATFORM_TIMEZONE,
    year: "numeric",
  })
    .format(new Date())
    .split("-")
    .map(Number);

  return Array.from({ length: MONTH_OPTION_COUNT }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1 - index));

    return date.toISOString().slice(0, 7);
  });
};

export const generateMetadata = async ({
  params,
}: PageProps<"/[locale]/leaderboards">): Promise<Metadata> => {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  const tLeaderboards = await getTranslations({
    locale,
    namespace: "leaderboards",
  });

  return { title: tLeaderboards("label") };
};

const LeaderboardsPage = async ({
  searchParams,
}: PageProps<"/[locale]/leaderboards">) => {
  const [locale, query] = await Promise.all([getLocale(), searchParams]);

  const { data: organizations, error: organizationsError } =
    await settle(getOrganizations());
  if (organizationsError) return <ErrorAlert />;

  const board: LeaderboardBoard = pick(leaderboardBoardValues, query.board);
  const scope: LeaderboardScope = pick(leaderboardScopeValues, query.scope);
  const organizationSlug =
    organizations.find(({ slug }) => slug === query.organizationSlug)?.slug ??
    organizations[0]?.slug ??
    "";
  const months = await getMonths();
  const period = pick([...months, "all"], query.period);
  const { page, pageSize } = resolvePagination(query.page, query.pageSize);

  const scopeQuery = {
    period,
    scope,
    ...(scope === "store" && { organizationSlug }),
  };

  const [session, cookieStore, ipHeaders] = await Promise.all([
    getSession(),
    cookies(),
    clientIpHeaders(),
  ]);

  const memberHeaders = { cookie: cookieStore.toString(), ...ipHeaders };

  const [
    { data: leaderboard, error },
    { data: milestones, error: milestonesError },
    { data: myRanks, error: myRanksError },
    { data: mySerials, error: mySerialsError },
  ] = await Promise.all([
    settle(
      fetcher<Leaderboard>(
        `/api/leaderboards?${new URLSearchParams({
          ...scopeQuery,
          board,
          limit: String(pageSize),
          offset: String((page - 1) * pageSize),
        })}`,
        { headers: ipHeaders },
      ),
    ),
    settle(
      fetcher<LeaderboardMilestone[]>(
        `/api/leaderboards/milestones?${new URLSearchParams({
          scope,
          ...(scope === "store" && { organizationSlug }),
        })}`,
        { headers: ipHeaders },
      ),
    ),
    session
      ? settle(
          fetcher<MyLeaderboardRank[]>(
            `/api/users/me/leaderboards?${new URLSearchParams(scopeQuery)}`,
            { headers: memberHeaders },
          ),
        )
      : { data: undefined, error: undefined },
    session
      ? settle(
          fetcher<MyCustomerSerial[]>("/api/users/me/customer-serials", {
            headers: memberHeaders,
          }),
        )
      : { data: undefined, error: undefined },
  ]);
  if (error) return <ErrorAlert />;

  const lastPage = Math.max(1, Math.ceil(leaderboard.total / pageSize));
  if (page > lastPage) {
    redirect({
      href: `/leaderboards?${new URLSearchParams({
        ...scopeQuery,
        board,
        page: String(lastPage),
        pageSize: String(pageSize),
      })}`,
      locale,
    });
  }

  return (
    <Leaderboards
      board={board}
      isSignedIn={!!session}
      leaderboard={leaderboard}
      milestones={milestones}
      milestonesFailed={!!milestonesError}
      months={months}
      mine={myRanks && mySerials && { ranks: myRanks, serials: mySerials }}
      mineFailed={!!myRanksError || !!mySerialsError}
      organizations={organizations}
      organizationSlug={organizationSlug}
      page={page}
      pageSize={pageSize}
      period={period}
      scope={scope}
    />
  );
};

export default LeaderboardsPage;
