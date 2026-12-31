import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import ErrorAlert from "@/components/ErrorAlert";
import StoreOpeningNotice from "@/components/StoreOpeningNotice";

import type { Locale } from "@/i18n/routing";

import { Alert } from "@mui/material";

import type {
  MyReservationsResponse,
  ReservationDatesResponse,
} from "@/types/reservations";

import { clientIpHeaders } from "@/utils/clientIp";
import { fetcher, settle } from "@/utils/fetcher";
import { getOrganization, redirectToCurrentSlug } from "@/utils/organizations";
import { getSession } from "@/utils/session";

import Reservations from ".";

interface ReservationsPageProps {
  params: Promise<{ locale: Locale; organizationSlug: string }>;
  searchParams: Promise<{
    date?: string;
    partySize?: string;
    startAt?: string;
  }>;
}

export const generateMetadata = async ({
  params,
}: ReservationsPageProps): Promise<Metadata> => {
  const { locale, organizationSlug } = await params;
  const [tReservations, { data: organization }] = await Promise.all([
    getTranslations({ locale, namespace: "reservations" }),
    settle(getOrganization(organizationSlug)),
  ]);

  return {
    title: tReservations("title", {
      organizationName: organization?.name || organizationSlug,
    }),
  };
};

const ReservationsPage = async ({
  params,
  searchParams,
}: ReservationsPageProps) => {
  const [{ organizationSlug }, choice, session, ipHeaders, tStoreOpening] =
    await Promise.all([
      params,
      searchParams,
      getSession(),
      clientIpHeaders(),
      getTranslations("storeOpening"),
    ]);

  const [
    { data: organization, error },
    { data: dates, error: datesError },
    { data: mine, error: mineError },
  ] = await Promise.all([
    settle(getOrganization(organizationSlug)),
    settle(
      fetcher<ReservationDatesResponse>(
        `/api/organizations/${organizationSlug}/reservations/dates`,
        { headers: ipHeaders },
      ),
    ),
    settle(
      session
        ? fetcher<MyReservationsResponse>("/api/users/me/reservations", {
            headers: { cookie: (await cookies()).toString(), ...ipHeaders },
          })
        : Promise.resolve(null),
    ),
  ]);
  if (error?.status === 404) notFound();
  if (error) return <ErrorAlert />;

  await redirectToCurrentSlug(
    organization,
    organizationSlug,
    (slug) => `/reservations/${slug}`,
    choice,
  );

  if (organization.closedAt) notFound();
  if (organization.comingSoon && !organization.openingDate)
    return <StoreOpeningNotice organization={organization} />;
  if (datesError || mineError) return <ErrorAlert />;
  if (organization.comingSoon && !dates.dates.length)
    return (
      <>
        {dates.maxPartySize > 0 && (
          <Alert severity="info">{tStoreOpening("reservationNotice")}</Alert>
        )}
        <StoreOpeningNotice
          organization={organization}
          showReservation={false}
        />
      </>
    );

  const partySize = Number(choice.partySize);

  return (
    <Reservations
      choice={{
        date: dates.dates.find((date) => date === choice.date),
        partySize:
          Number.isInteger(partySize) &&
          partySize >= 1 &&
          partySize <= dates.maxPartySize
            ? String(partySize)
            : undefined,
        startAt: choice.startAt,
      }}
      dates={dates}
      mine={mine}
      organization={organization}
    />
  );
};

export default ReservationsPage;
