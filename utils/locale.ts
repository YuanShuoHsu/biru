import type { Locale } from "@/i18n/routing";
import { routing } from "@/i18n/routing";

import type { LocalizedText } from "@/types/locale";

export const localize = (text: LocalizedText, lang: Locale) =>
  text[lang] ||
  text[routing.defaultLocale] ||
  Object.values(text).find(Boolean) ||
  "";
