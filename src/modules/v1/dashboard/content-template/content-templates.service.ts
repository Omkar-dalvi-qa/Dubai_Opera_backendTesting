import { prisma } from '@/config/prisma';
import {
  GetAllContentTemplatesParams,
  CreateContentTemplatePayload,
  UpdateContentTemplatePayload,
} from './content-templates.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

export class ContentTemplateService {
  async getAllContentTemplates(params: GetAllContentTemplatesParams) {
    const { page, limit, search, sort, is_all, is_limited, is_active, content_type } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query: { search, sort },
      searchFields: [{ field: 'name' }, { field: 'content_body' }],
      filterFields: [
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'content_type', field: 'content_type', type: 'string' }
      ],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
        { key: 'content_type', field: 'content_type' },
        { key: 'id', field: 'id' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.content_template,
    });

    const where: any = {
      ...queryWhere,
      is_deleted: false,
    };

    if (is_active !== undefined && is_active !== null) {
      where.is_active = is_active;
    }

    if (content_type) {
      where.content_type = content_type;
    }

    const selectFields = is_limited
      ? {
          id: true,
          name: true,
          content_type: true,
        }
      : {
          id: true,
          name: true,
          content_body: true,
          image_url: true,
          content_type: true,
          is_active: true,
          created_at: true,
          updated_at: true,
        };

    const [contentTemplates, total] = await Promise.all([
      prisma.content_template.findMany({
        skip,
        take,
        where,
        orderBy,
        select: selectFields,
      }),
      prisma.content_template.count({ where }),
    ]);

    const dataToSend = {
      pageHeader: {
        title: 'Content Templates',
        key: 'content_templates',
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
              { label: 'Active', value: true },
              { label: 'Inactive', value: false },
            ],
          },
          {
            key: 'content_type',
            label: 'Content Type',
            type: 'select',
            options: [
              { label: 'Terms & Conditions', value: 'EVENT_TERMS_CONDITIONS' },
              { label: 'Dress Code', value: 'EVENT_DRESS_CODE' },
            ],
          }
        ],
      },
      tableHeader: [
        {
          key: 'name',
          title: 'Name',
          type: 'text',
          width: 250,
          sortable: true,
        },
        {
          key: 'content_type',
          title: 'Content Type',
          type: 'text',
          width: 200,
          sortable: true,
        },
        {
          key: 'is_active',
          title: 'Active',
          type: 'boolean',
          width: 100,
          sortable: true,
        },
        {
          key: 'created_at',
          title: 'Created at',
          type: 'date',
          width: 150,
          sortable: true,
        },
        {
          key: 'updated_at',
          title: 'Updated at',
          type: 'date',
          width: 150,
          sortable: true,
        },
      ],
      data: contentTemplates,
    };

    return { contentTemplates: dataToSend, total };
  }

  async getContentTemplateById(id: number) {
    const contentTemplate = await prisma.content_template.findFirst({
      where: {
        id: id,
        is_deleted: false,
      },
    });

    if (!contentTemplate) {
      throw new Error('Content template was not found');
    }

    return contentTemplate;
  }

  async createContentTemplate(payload: CreateContentTemplatePayload) {
    const { name, content_body, content_type, is_active = true, image_url } = payload;

    const normalizedImage =
      content_type === 'EVENT_DRESS_CODE' && image_url != null && String(image_url).trim() !== ''
        ? String(image_url).trim().slice(0, 255)
        : null;

    const contentTemplate = await prisma.content_template.create({
      data: {
        name,
        content_body,
        content_type,
        is_active,
        image_url: normalizedImage,
        is_deleted: false,
      },
    });

    return contentTemplate;
  }

  async updateContentTemplate(id: number, payload: UpdateContentTemplatePayload) {
    const existingTemplate = await prisma.content_template.findFirst({
      where: {
        id: id,
        is_deleted: false,
      },
    });

    if (!existingTemplate) {
      throw new Error('Content template was not found');
    }

    const nextType = payload.content_type ?? existingTemplate.content_type;
    let nextImage: string | null = existingTemplate.image_url ?? null;

    if (payload.image_url !== undefined) {
      const t = payload.image_url;
      nextImage = t != null && String(t).trim() !== '' ? String(t).trim().slice(0, 255) : null;
    }

    if (nextType === 'EVENT_TERMS_CONDITIONS') {
      nextImage = null;
    }

    if (nextType === 'EVENT_DRESS_CODE' && (!nextImage || nextImage.trim() === '')) {
      throw new Error('Image is required for dress code content templates');
    }

    const updatedTemplate = await prisma.content_template.update({
      where: { id },
      data: {
        ...(payload.name !== undefined && { name: payload.name }),
        ...(payload.content_body !== undefined && { content_body: payload.content_body }),
        ...(payload.content_type !== undefined && { content_type: payload.content_type }),
        ...(payload.is_active !== undefined && { is_active: payload.is_active }),
        image_url: nextImage,
      },
    });

    return updatedTemplate;
  }

  async deleteContentTemplate(id: number) {
    const existingTemplate = await prisma.content_template.findFirst({
      where: {
        id: id,
        is_deleted: false,
      },
    });

    if (!existingTemplate) {
      throw new Error('Content template was not found');
    }

    const deletedTemplate = await prisma.content_template.update({
      where: { id },
      data: {
        is_deleted: true,
        is_active: false,
      },
    });

    return deletedTemplate;
  }

  async deleteContentTemplateBulk(ids: number[]) {
    if (!ids.length) {
      return { count: 0 };
    }

    const existing = await prisma.content_template.findMany({
      where: {
        id: { in: ids },
        is_deleted: false,
      },
      select: { id: true },
    });

    const existingIds = existing.map((c) => c.id);
    
    await prisma.content_template.updateMany({
      where: { id: { in: existingIds } },
      data: { is_deleted: true, is_active: false },
    });

    return { count: existingIds.length, deletedIds: existingIds };
  }
}
