import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import ErrorAlert from "@/components/ErrorAlert";

import { query } from "@/constants/query";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import { settle } from "@/utils/fetcher";
import { getHref } from "@/utils/href";
import { getOrganization, redirectToCurrentSlug } from "@/utils/organizations";
import { getReservation } from "@/utils/reservations";
import { getSession } from "@/utils/session";

import Reservation from ".";

interface ReservationPageProps {
  params: Promise<{
    locale: Locale;
    organizationSlug: string;
    reservationId: string;
  }>;
}

export const generateMetadata = async ({
  params,
}: ReservationPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tReservations = await getTranslations({
    locale,
    namespace: "reservations",
  });

  return {
    robots: { follow: true, index: false },
    title: tReservations("reservation"),
  };
};

const ReservationPage = async ({ params }: ReservationPageProps) => {
  const { locale, organizationSlug, reservationId } = await params;

  const { data: organization, error } = await settle(
    getOrganization(organizationSlug),
  );
  if (error?.status === 404) notFound();
  if (error) return <ErrorAlert />;

  await redirectToCurrentSlug(
    organization,
    organizationSlug,
    (slug) => `/reservations/${slug}/${reservationId}`,
  );

  if (!(await getSession()))
    redirect({
      href: getHref("/auth/sign-in", {
        [query.redirectTo]: `/reservations/${organization.slug}/${reservationId}`,
      }),
      locale,
    });

  const { data: reservation, error: reservationError } = await settle(
    getReservation(organization.slug, reservationId),
  );
  if (reservationError?.status === 404) notFound();
  if (reservationError) return <ErrorAlert />;

  return <Reservation organization={organization} reservation={reservation} />;
};

export default ReservationPage;
