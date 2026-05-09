import { prisma } from "@/config/prisma";

export async function resolveTranslationLanguageId(
    locale: string | undefined | null,
  ): Promise<number | null> {
    const localeCodeRaw = locale != null ? String(locale).trim() : '';
    if (!localeCodeRaw || localeCodeRaw.toLowerCase() === 'en') {
      return null;
    }
    const langRow = await prisma.languages.findFirst({
      where: {
        code: { equals: localeCodeRaw, mode: 'insensitive' },
        is_deleted: false,
        is_active: true,
      },
      select: { id: true },
    });
    return langRow?.id ?? null;
  }