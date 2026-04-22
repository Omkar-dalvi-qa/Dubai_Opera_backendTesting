import { prisma } from "@/config/prisma";

export async function getTranslations(language: string, keys: string[]) {
    const lang = await prisma.languages.findUnique({
        where: { code: language }
    });

    if (!lang) return {};

    const records = await prisma.language_translations.findMany({
        where: {
            language_id: lang.id,
            key: { in: keys },
            is_deleted: false,
            is_active: true
        }
    });

    return Object.fromEntries(records.map(r => [r.key, r.value]));
}
