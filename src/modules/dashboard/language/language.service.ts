import { prisma } from '@/config/prisma';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { GetAllLanguagesParams, LanguagePayload, UpdateLanguagePayload } from './language.types';

export class LanguageService {
  async getAllLanguages(params: GetAllLanguagesParams) {
    const { page, limit, search, sort, is_all, is_limited } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { where, orderBy } = buildPrismaQuery({
      query: { search, sort },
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
            label: 'Active',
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

  async getLanguageById(id: string) {
    let language = {};

    if (id !== 'new') {
      const languageId = parseInt(id, 10);

      if (isNaN(languageId)) {
        throw new Error('Invalid language id');
      }

      const languageData = await prisma.languages.findFirst({
        where: { id: languageId, is_deleted: false },
      });

      if (!languageData) {
        throw new Error('Language not found');
      }

      language = {
        ...languageData,
      };
    }

    // const dataToSend = {
    //   pageHeader: {
    //     title: 'Language',
    //     key: 'language',
    //   },
    //   formLayout: {
    //     type: 'grid',
    //     columns: 2,
    //   },
    //   formFields: [
    //     {
    //       key: 'name',
    //       label: 'Name',
    //       type: 'text',
    //       required: true,
    //       placeholder: 'English',
    //     },
    //     {
    //       key: 'code',
    //       label: 'Code',
    //       type: 'text',
    //       required: true,
    //       placeholder: 'en',
    //     },
    //     {
    //       key: 'is_translated',
    //       label: 'Translated',
    //       type: 'switch',
    //       required: false,
    //     },
    //     {
    //       key: 'is_active',
    //       label: 'Status',
    //       type: 'switch',
    //       required: true,
    //     },
    //   ],
    //   values: language,
    // };

    return language;
  }

  async createLanguage(payload: LanguagePayload) {
    const { name, code, is_translated = false, is_active = true } = payload;

    // Check for duplicate code
    const duplicateCode = await prisma.languages.findFirst({
      where: {
        code,
        is_deleted: false,
      },
    });

    if (duplicateCode) {
      throw new Error('Language code already exists');
    }

    // Check for duplicate name
    const duplicateName = await prisma.languages.findFirst({
      where: {
        name,
        is_deleted: false,
      },
    });

    if (duplicateName) {
      throw new Error('Language name already exists');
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

  async updateLanguage(id: string, payload: UpdateLanguagePayload) {
    const languageId = parseInt(id, 10);

    if (isNaN(languageId)) {
      throw new Error('Invalid language id');
    }

    const existingLanguage = await prisma.languages.findFirst({
      where: {
        id: languageId,
        is_deleted: false,
      },
    });

    if (!existingLanguage) {
      throw new Error('Language not found');
    }

    // Check for duplicate code if code is being updated
    if (payload.code !== undefined && payload.code !== existingLanguage.code) {
      const duplicateCode = await prisma.languages.findFirst({
        where: {
          id: { not: languageId },
          code: payload.code,
          is_deleted: false,
        },
      });

      if (duplicateCode) {
        throw new Error('Language code already exists');
      }
    }

    // Check for duplicate name if name is being updated
    if (payload.name !== undefined && payload.name !== existingLanguage.name) {
      const duplicateName = await prisma.languages.findFirst({
        where: {
          id: { not: languageId },
          name: payload.name,
          is_deleted: false,
        },
      });

      if (duplicateName) {
        throw new Error('Language name already exists');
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
      where: { id: languageId },
      data: updateData,
    });

    return updatedLanguage;
  }

  async deleteLanguage(id: string) {
    const languageId = parseInt(id, 10);

    if (isNaN(languageId)) {
      throw new Error('Invalid language id');
    }

    const existingLanguage = await prisma.languages.findFirst({
      where: {
        id: languageId,
        is_deleted: false,
      },
    });

    if (!existingLanguage) {
      throw new Error('Language not found');
    }

    const deletedLanguage = await prisma.languages.update({
      where: { id: languageId },
      data: {
        is_deleted: true,
        is_active: false,
      },
    });

    return deletedLanguage;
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
      throw new Error('Translation not found');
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
        `Translation key "${key}" already exists for languages: ${existingLanguageIds.join(', ')}`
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
