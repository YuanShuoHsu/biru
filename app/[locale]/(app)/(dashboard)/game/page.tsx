import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import GameContent from ".";

import { routing } from "@/i18n/routing";

export const generateMetadata = async ({
  params,
}: PageProps<"/[locale]/game">): Promise<Metadata> => {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  const tGame = await getTranslations({ locale, namespace: "game" });

  return { title: tGame("label") };
};

const GamePage = () => <GameContent />;

export default GamePage;
