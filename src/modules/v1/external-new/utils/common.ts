import { prisma } from "@/config/prisma";
import { product_type } from "@prisma/client";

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

export const productTypeMap = {
  EVENT: [product_type.EVENT],
  COURSE: [product_type.COURSE, product_type.PRIVATE_SESSION],
  PRODUCT: [product_type.SINGLE],
  CASH_CARD: [product_type.CASH_CARD],
};