import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import OrganizationEntry from "@/components/OrganizationEntry";

import type { Locale } from "@/i18n/routing";

interface WaitlistBoardPageProps {
  params: Promise<{ locale: Locale }>;
}

export const generateMetadata = async ({
  params,
}: WaitlistBoardPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tWaitlist = await getTranslations({ locale, namespace: "waitlist" });

  return { title: tWaitlist("board.label") };
};

const WaitlistBoardPage = () => <OrganizationEntry />;

export default WaitlistBoardPage;
