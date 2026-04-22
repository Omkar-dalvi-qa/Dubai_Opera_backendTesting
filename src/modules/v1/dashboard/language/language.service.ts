import { prisma } from '@/config/prisma';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { GetAllLanguagesParams, LanguagePayload, UpdateLanguagePayload } from './language.types';

export class LanguageService {
  /**
   * Active non-English languages flagged for translation (product form / product_translation).
   */
  async getLanguagesForProductForm() {
    return prisma.languages.findMany({
      where: {
        is_deleted: false,
        is_active: true,
        is_translated: true,
        NOT: {
          code: { equals: 'en', mode: 'insensitive' },
        },
      },
      select: {
        id: true,
        name: true,
        code: true,
      },
      orderBy: [{ name: 'asc' }],
    });
  }

  async getAllLanguages(params: GetAllLanguagesParams) {
    const { page, limit, search, sort, is_all, is_limited, is_active, is_translated } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { where, orderBy } = buildPrismaQuery({
      query: { search, sort, is_active, is_translated },
      searchFields: [{ field: 'name' }, { field: 'code' }],
      filterFields: [
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'is_translated', field: 'is_translated', type: 'boolean' },
      ],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
        { key: 'code', field: 'code' },
        { key: 'is_active', field: 'is_active' },
        { key: 'is_translated', field: 'is_translated' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.languages,
    });
    
    if (is_all === true) {
      where.AND.push({ is_active: true });
    }

    const whereClause = {
      ...where,
      is_deleted: false,
    };

    const selectFields = is_limited
      ? {
        id: true,
        name: true,
        code: true,
      }
      : {
        id: true,
        name: true,
        code: true,
        is_translated: true,
        is_active: true,
        created_at: true,
        updated_at: true,
      };

    const [languages, total] = await Promise.all([
      prisma.languages.findMany({
        skip,
        take,
        where: whereClause,
        orderBy,
        select: selectFields,
      }),
      prisma.languages.count({ where: whereClause }),
    ]);

    const dataToSend = {
      pageHeader: {
        title: 'Languages',
        key: 'languages',
        showSearch: true,
        showAdd: true,
        addType: 'page',
        showDateRangeFilter: false,
        filterBy: [
          {
            key: 'is_active',
            label: 'Status',
            type: 'boolean',
            options: [
              {
                label: 'Active',
                value: true,
              },
              {
                label: 'Inactive',
                value: false,
              },
            ],
          },
          {
            key: 'is_translated',
            label: 'Translated',
            type: 'boolean',
            options: [
              {
                label: 'Translated',
                value: true,
              },
              {
                label: 'Not Translated',
                value: false,
              },
            ],
          },
        ],
      },
      tableHeader: [
        {
          key: 'name',
          title: 'Name',
          type: 'text',
          width: 150,
          sortable: true,
        },
        {
          key: 'code',
          title: 'Code',
          type: 'text',
          width: 150,
          sortable: true,
        },
        {
          key: 'is_translated',
          title: 'Translated',
          type: 'boolean',
          width: 150,
          sortable: true,
        },
        {
          key: 'is_active',
          title: 'Active',
          type: 'boolean',
          width: 150,
          sortable: true,
        },
        {
          key: 'created_at',
          title: 'Created At',
          type: 'date',
          width: 150,
          sortable: true,
        },
        {
          key: 'updated_at',
          title: 'Updated At',
          type: 'date',
          width: 150,
          sortable: true,
        },
      ],
      data: languages,
    };

    return { languages: dataToSend, total };
  }

  async getLanguageById(id: number) {
    const languageData = await prisma.languages.findFirst({
      where: { id, is_deleted: false },
    });

    if (!languageData) {
      throw new Error('Language was not found');
    }

    const language = {
      ...languageData,
    };

    return language;
  }

  async createLanguage(payload: LanguagePayload) {
    const { name, code, is_translated = false, is_active = true } = payload;

    // Check for duplicate code (including soft-deleted ones due to unique constraint)
    const duplicateCode = await prisma.languages.findFirst({
      where: {
        code,
      },
    });

    if (duplicateCode) {
      if (duplicateCode.is_deleted) {
        throw new Error('This language code was previously deleted. Please use a different code.');
      }
      throw new Error('A language with this code already exists');
    }

    // Check for duplicate name (only non-deleted)
    const duplicateName = await prisma.languages.findFirst({
      where: {
        name,
        is_deleted: false,
      },
    });

    if (duplicateName) {
      throw new Error('A language with this name already exists');
    }

    const language = await prisma.languages.create({
      data: {
        name,
        code,
        is_translated,
        is_active,
        is_deleted: false,
      },
    });

    return language;
  }

  async updateLanguage(id: number, payload: UpdateLanguagePayload) {
    const existingLanguage = await prisma.languages.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingLanguage) {
      throw new Error('Language was not found');
    }

    // Check for duplicate code if code is being updated
    if (payload.code !== undefined && payload.code !== existingLanguage.code) {
      const duplicateCode = await prisma.languages.findFirst({
        where: {
          id: { not: id },
          code: payload.code,
          is_deleted: false,
        },
      });

      if (duplicateCode) {
        throw new Error('A language with this code already exists');
      }
    }

    // Check for duplicate name if name is being updated
    if (payload.name !== undefined && payload.name !== existingLanguage.name) {
      const duplicateName = await prisma.languages.findFirst({
        where: {
          id: { not: id },
          name: payload.name,
          is_deleted: false,
        },
      });

      if (duplicateName) {
        throw new Error('A language with this name already exists');
      }
    }

    const updateData: any = {};

    if (payload.name !== undefined) {
      updateData.name = payload.name;
    }
    if (payload.code !== undefined) {
      updateData.code = payload.code;
    }
    if (payload.is_translated !== undefined) {
      updateData.is_translated = payload.is_translated;
    }
    if (payload.is_active !== undefined) {
      updateData.is_active = payload.is_active;
    }

    const updatedLanguage = await prisma.languages.update({
      where: { id },
      data: updateData,
    });

    return updatedLanguage;
  }

  async deleteLanguage(id: number) {
    const existingLanguage = await prisma.languages.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingLanguage) {
      throw new Error('Language was not found');
    }

    // Append timestamp to code to ensure uniqueness when soft-deleting
    const timestamp = Date.now();
    const uniqueCode = `${existingLanguage.code}_deleted_${timestamp}`;

    const deletedLanguage = await prisma.languages.update({
      where: { id },
      data: {
        is_deleted: true,
        is_active: false,
        code: uniqueCode,
      },
    });

    return deletedLanguage;
  }

  async deleteLanguageBulk(ids: number[]) {
    if (!ids.length) {
      return { count: 0 };
    }

    const existing = await prisma.languages.findMany({
      where: {
        id: { in: ids },
        is_deleted: false,
      },
      select: { id: true, code: true },
    });

    const existingIds = existing.map((l) => l.id);
    let count = 0;

    for (const row of existing) {
      const timestamp = Date.now();
      const uniqueCode = `${row.code}_deleted_${timestamp}`;
      await prisma.languages.update({
        where: { id: row.id },
        data: {
          is_deleted: true,
          is_active: false,
          code: uniqueCode,
        },
      });
      count += 1;
    }

    return { count, deletedIds: existingIds };
  }

  async getLanguageTranslations() {
    const translations = await prisma.languages.findMany({
      where: {
        is_active: true,
        is_translated: true,
        is_deleted: false,
      },
      select: {
        id: true,
        name: true,
        code: true,
      },
    });

    return translations;
  }

  async getAllLanguageTranslations() {
    const translations = await prisma.language_translations.findMany({
      where: {
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        language_id: true,
        key: true,
        value: true,
        is_active: true,
        is_deleted: true,
        created_at: true,
        updated_at: true,
      },
      orderBy: {
        key: 'asc',
      },
    });

    return translations;
  }

  async upsertTranslation(languageId: number, key: string, value: string) {
    // Check if translation exists
    const existing = await prisma.language_translations.findFirst({
      where: {
        language_id: languageId,
        key,
        is_deleted: false,
      },
    });

    if (existing) {
      // Update existing translation
      return await prisma.language_translations.update({
        where: { id: existing.id },
        data: {
          value,
          updated_at: new Date(),
        },
      });
    } else {
      // Create new translation
      return await prisma.language_translations.create({
        data: {
          language_id: languageId,
          key,
          value,
          is_active: true,
          is_deleted: false,
        },
      });
    }
  }

  async updateTranslation(languageId: number, key: string, value: string) {
    // Find existing translation
    const existing = await prisma.language_translations.findFirst({
      where: {
        language_id: languageId,
        key,
        is_deleted: false,
      },
    });

    if (!existing) {
      throw new Error('Translation was not found');
    }

    // Update existing translation
    return await prisma.language_translations.update({
      where: { id: existing.id },
      data: {
        value,
        updated_at: new Date(),
      },
    });
  }

  async bulkCreateTranslations(key: string, translations: Array<{ language_id: number; value: string }>) {
    // Check if key already exists for any of the languages
    const existingTranslations = await prisma.language_translations.findMany({
      where: {
        key,
        language_id: { in: translations.map((t) => t.language_id) },
        is_deleted: false,
      },
    });

    if (existingTranslations.length > 0) {
      const existingLanguageIds = existingTranslations.map((t) => t.language_id);
      throw new Error(
        `This translation key already exists for the following language IDs: ${existingLanguageIds.join(', ')}`
      );
    }

    // Create all translations
    const createdTranslations = await prisma.$transaction(
      translations.map((translation) =>
        prisma.language_translations.create({
          data: {
            language_id: translation.language_id,
            key,
            value: translation.value,
            is_active: true,
            is_deleted: false,
          },
        })
      )
    );

    return createdTranslations;
  }
}
