import { prisma } from '../../src/config/prisma';
import * as fs from 'fs';
import * as path from 'path';

export const seedLanguages = async () => {
    console.log('🌱 Seeding Languages...');

    // 1. Upsert Languages
    const languages = [
        { name: 'English', code: 'en' },
        { name: 'Arabic', code: 'ar' },
    ];

    const languageMap = new Map<string, number>();

    for (const lang of languages) {
        const upsertedLang = await prisma.languages.upsert({
            where: { code_is_deleted: { code: lang.code, is_deleted: false } },
            update: {},
            create: {
                name: lang.name,
                code: lang.code,
                is_active: true,
            },
        });
        languageMap.set(lang.code, upsertedLang.id);
    }

    // 2. Seed Translations
    const localesDir = path.join(__dirname, 'locales');

    for (const langCode of languageMap.keys()) {
        const filePath = path.join(localesDir, `${langCode}.json`);

        if (fs.existsSync(filePath)) {
            const fileContent = fs.readFileSync(filePath, 'utf-8');
            const translations = JSON.parse(fileContent);
            const languageId = languageMap.get(langCode);

            if (languageId) {
                console.log(`   Processing translations for ${langCode}...`);

                for (const [key, value] of Object.entries(translations)) {
                    await prisma.language_translations.upsert({
                        where: {
                            language_id_key_is_deleted: {
                                language_id: languageId,
                                key: key,
                                is_deleted: false,
                            },
                        },
                        update: {
                            value: value as string,
                        },
                        create: {
                            language_id: languageId,
                            key: key,
                            value: value as string,
                            is_active: true,
                        },
                    });
                }
            }
        } else {
            console.warn(`⚠️ Warning: Locale file not found for ${langCode} at ${filePath}`);
        }
    }

    console.log('✅ Languages & Translations seeded successfully!');
};
