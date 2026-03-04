import { prisma } from '../../src/config/prisma';
import * as fs from 'fs';
import * as path from 'path';

export const seedLanguages = async () => {
    console.log('🌱 Seeding Languages...');

    // 1. Upsert Languages
    const languages = [
        { name: 'English', code: 'en' },
        { name: 'Arabic', code: 'ar' },
        { name: 'Spanish', code: 'es' },
        { name: 'French', code: 'fr' },
        { name: 'German', code: 'de' },
        { name: 'Italian', code: 'it' },
        { name: 'Portuguese', code: 'pt' },
        { name: 'Russian', code: 'ru' },
        { name: 'Chinese', code: 'zh' },
        { name: 'Japanese', code: 'ja' },
        { name: 'Korean', code: 'ko' },
        { name: 'Hindi', code: 'hi' },
        { name: 'Turkish', code: 'tr' },
        { name: 'Dutch', code: 'nl' },
        { name: 'Polish', code: 'pl' },
        { name: 'Swedish', code: 'sv' },
        { name: 'Norwegian', code: 'no' },
        { name: 'Danish', code: 'da' },
        { name: 'Finnish', code: 'fi' },
        { name: 'Greek', code: 'el' },
        { name: 'Hebrew', code: 'he' },
        { name: 'Thai', code: 'th' },
        { name: 'Vietnamese', code: 'vi' },
        { name: 'Indonesian', code: 'id' },
        { name: 'Malay', code: 'ms' },
        { name: 'Urdu', code: 'ur' },
        { name: 'Bengali', code: 'bn' },
        { name: 'Tamil', code: 'ta' },
        { name: 'Telugu', code: 'te' },
        { name: 'Marathi', code: 'mr' },
    ];

    const languageMap = new Map<string, number>();
    let createdCount = 0;
    let updatedCount = 0;

    for (const lang of languages) {
        try {
            // console.log('finding language===>', lang);
            const existing = await prisma.languages.findFirst({
                where: { code: lang.code, is_deleted: false },
                
            });

            // console.log('existing===>', existing);

            let upsertedLang;
            if (existing) {
                // console.log('updating language===>', lang);
                upsertedLang = await prisma.languages.update({
                    where: { id: existing.id },
                    data: {
                        name: lang.name,
                        is_active: true,
                    },
                });
                updatedCount++;
                // console.log('upsertedLang===>1', upsertedLang);
            } else {
                // console.log('creating language===>', lang);
                upsertedLang = await prisma.languages.create({
                    data: {
                        name: lang.name,
                        code: lang.code,
                        is_active: true,
                    },
                });
                // console.log('upsertedLang===>2', upsertedLang);
                createdCount++;
            }
            languageMap.set(lang.code, upsertedLang.id);
        } catch (error) {
            console.error(`❌ Error seeding language ${lang.code}:`, error);
        }
    }

    console.log(`   Languages processed: ${createdCount} created, ${updatedCount} updated`);

    // 2. Seed Translations
    const localesDir = path.join(__dirname, 'locales');
    let translationCount = 0;

    for (const langCode of languageMap.keys()) {
        const filePath = path.join(localesDir, `${langCode}.json`);

        if (fs.existsSync(filePath)) {
            const fileContent = fs.readFileSync(filePath, 'utf-8');
            const translations = JSON.parse(fileContent);
            const languageId = languageMap.get(langCode);

            if (languageId) {
                console.log(`Processing translations for ${langCode}...`);

                for (const [key, value] of Object.entries(translations)) {
                    try {
                        const existingTranslation = await prisma.language_translations.findFirst({
                            where: {
                                language_id: languageId,
                                key: key,
                                is_deleted: false,
                                is_active: true,
                            },
                        });

                        if (existingTranslation) {
                            await prisma.language_translations.update({
                                where: { id: existingTranslation.id },
                                data: {
                                    value: value as string,
                                    is_active: true,
                                    is_deleted: false,
                                },
                            });
                        } else {
                            await prisma.language_translations.create({
                                data: {
                                    language_id: languageId,
                                    key: key,
                                    value: value as string,
                                    is_active: true,
                                },
                            });
                        }
                        translationCount++;
                    } catch (error) {
                        console.error(`   ❌ Error seeding translation ${key} for ${langCode}:`, error);
                    }
                }
            }
        } else {
            console.warn(`   ⚠️  Warning: Locale file not found for ${langCode} at ${filePath}`);
        }
    }

    console.log(`✅ Languages & Translations seeded successfully! (${translationCount} translations processed)`);
};
