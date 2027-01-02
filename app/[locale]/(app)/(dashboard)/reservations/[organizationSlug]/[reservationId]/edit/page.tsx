import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import ErrorAlert from "@/components/ErrorAlert";
import ReservationForm from "@/components/ReservationForm";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import { Container } from "@mui/material";

import type { ReservationDatesResponse } from "@/types/reservations";

import { clientIpHeaders } from "@/utils/clientIp";
import { fetcher, settle } from "@/utils/fetcher";
import { getOrganization } from "@/utils/organizations";
import { getReservation } from "@/utils/reservations";

interface ReservationEditPageProps {
  params: Promise<{
    locale: Locale;
    organizationSlug: string;
    reservationId: string;
  }>;
}

export const generateMetadata = async ({
  params,
}: ReservationEditPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tReservations = await getTranslations({
    locale,
    namespace: "reservations",
  });

  return {
    robots: { follow: true, index: false },
    title: tReservations("edit.label"),
  };
};

const ReservationEditPage = async ({ params }: ReservationEditPageProps) => {
  const { locale, organizationSlug, reservationId } = await params;

  const [
    { data: organization, error },
    { data: reservation, error: reservationError },
    { data: dates, error: datesError },
  ] = await Promise.all([
    settle(getOrganization(organizationSlug)),
    settle(getReservation(organizationSlug, reservationId)),
    settle(
      fetcher<ReservationDatesResponse>(
        `/api/organizations/${organizationSlug}/reservations/dates`,
        { headers: await clientIpHeaders() },
      ),
    ),
  ]);
  if (error?.status === 404) notFound();
  if (error || datesError) return <ErrorAlert />;

  // 沒登入、不能再修改時，由詳情頁說明
  if (reservationError || !reservation.canModify)
    return redirect({
      href: `/reservations/${organization.slug}/${reservationId}`,
      locale,
    });

  return (
    <Container disableGutters maxWidth="sm">
      <ReservationForm
        dates={dates}
        organization={organization}
        reservation={reservation}
      />
    </Container>
  );
};

export default ReservationEditPage;
