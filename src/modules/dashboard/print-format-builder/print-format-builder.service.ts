import { prisma } from '../../../config/prisma';
import {
  GetAllPrintFormatBuildersParams,
  CreatePrintFormatBuilderPayload,
  UpdatePrintFormatBuilderPayload,
} from './print-format-builder.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { getReservationPrintData, generateHTMLTemplate, fillHTMLTemplate } from '@/utils/print.service';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

export class PrintFormatBuilderService {
  async getAllPrintFormatBuilders(params: GetAllPrintFormatBuildersParams, user: AuthenticatedRequest['user']) {
    const { page, limit, is_all, is_active } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);
    const { organization } = user.data_scope;

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query: params,
      searchFields: [{ field: 'name' }],
      filterFields: [
        { key: 'business_unit_id', field: 'business_unit_id', type: 'number' },
        { key: 'format_type', field: 'format_type', type: 'string' },
        { key: 'is_active', field: 'is_active', type: 'boolean' },
      ],
      sortFields: [
        { key: 'name', field: 'name' },
        { key: 'format_type', field: 'format_type' },
        { key: 'is_active', field: 'is_active' },
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
      ],
      defaultSort: { key: 'updated_at', sortOrder: 'desc' },
      modelWhereType: prisma.print_format_builder,
    });

    if (is_all === true) {
      queryWhere.AND.push({ is_active: true });
    }

    // NOTE: We intentionally do not filter by organization_id here
    // so that all layouts are visible regardless of organization.
    const where: any = {
      ...queryWhere,
      is_deleted: false,
    };

    if (is_active !== undefined) {
      where.is_active = is_active;
    }

    const selectFields = {
      id: true,
      name: true,
      business_unit: {
        select: {
          id: true,
          name: true,
        },
      },
      font_family: true,
      format_type: true,
      paper_size: true,
      html_content: true,
      elements: true,
      is_active: true,
      created_at: true,
      updated_at: true,
    };

    const [layouts, total] = await Promise.all([
      prisma.print_format_builder.findMany({
        skip,
        take,
        where,
        orderBy,
        select: selectFields,
      }),
      prisma.print_format_builder.count({ where }),
    ]);

    const transformedLayouts = layouts.map((layout) => {
      return {
        ...layout,
        business_unit: layout.business_unit?.name,
      };
    });

    const businessUnits = await prisma.business_unit.findMany({
      where: {
        organization_id: organization,
        is_deleted: false,
      },
      select: { id: true, name: true },
    });

    const dataToSend = {
      pageHeader: {
        title: 'Print Format Builder',
        key: 'print_format_builder',
        showSearch: true,
        showAdd: true,
        addType: 'page',
        showDateRangeFilter: false,
        filterBy: [
          {
            key: 'business_unit_id',
            label: 'Business Unit',
            type: 'select',
            options: businessUnits.map(bu => ({
              label: bu.name,
              value: bu.id,
            })),
          },
          {
            key: 'format_type',
            label: 'Format Type',
            type: 'select',
            options: [
              {
                label: 'Ticket',
                value: 'ticket',
              },
              {
                label: 'Receipt',
                value: 'receipt',
              },
            ],
          },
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
          key: 'format_type',
          title: 'Format Type',
          type: 'text',
          width: 150,
          sortable: true,
        },
        {
          key: 'paper_size',
          title: 'Paper Size',
          type: 'text',
          width: 150,
          sortable: true,
        },
        {
          key: 'business_unit',
          title: 'Business Unit',
          type: 'text',
          width: 150,
          sortable: false,
        },
        {
          key: 'is_active',
          title: 'Active',
          type: 'boolean',
          width: 100,
          sortable: true,
        },
      ],
      data: transformedLayouts,
    };

    return {
      data: dataToSend,
      total,
    };
  }

  async getPrintFormatBuilderById(id: number) {
    const layout = await prisma.print_format_builder.findFirst({
      where: {
        id,
        is_deleted: false,
      },
      select: {
        id: true,
        name: true,
        business_unit_id: true,
        font_family: true,
        format_type: true,
        paper_size: true,
        paper_width: true,
        paper_height: true,
        html_content: true,
        elements: true,
        is_active: true,
        created_at: true,
        updated_at: true,
      },
    });

    if (!layout) {
      throw new Error('Print format builder was not found');
    }

    return layout;
  }

  async createPrintFormatBuilder(
    payload: CreatePrintFormatBuilderPayload,
    organizationId: number,
    userId: number,
  ) {
    const elements = typeof payload.elements === 'string' ? JSON.parse(payload.elements) : (payload.elements ?? []);
    const htmlContent = await generateHTMLTemplate({layout: payload, elements});
    const layout = await prisma.print_format_builder.create({
      data: {
        name: payload.name,
        business_unit_id: payload.business_unit_id ?? null,
        font_family: payload.font_family ?? "Arial",
        format_type: payload.format_type,
        paper_size: payload.paper_size,
        paper_width: payload.paper_width,
        paper_height: payload.paper_height,
        html_content: htmlContent,
        elements: payload.elements || null,
        organization_id: organizationId,
        created_by: String(userId),
        is_active: true,
        is_deleted: false,
      },
      select: {
        id: true,
        name: true,
        business_unit_id: true,
        font_family: true,
        format_type: true,
        html_content: true,
        elements: true,
        is_active: true,
        created_at: true,
        updated_at: true,
      },
    });

    return layout;
  }

  async updatePrintFormatBuilder(
    id: number,
    payload: UpdatePrintFormatBuilderPayload,
    organizationId: number,
  ) {
    const elements = typeof payload.elements === 'string' ? JSON.parse(payload.elements) : (payload.elements ?? []);
    const htmlContent = await generateHTMLTemplate({layout: payload, elements});
    // Check if layout exists and belongs to organization
    const existing = await prisma.print_format_builder.findFirst({
      where: {
        id,
        organization_id: organizationId,
        is_deleted: false,
      },
    });

    if (!existing) {
      throw new Error('Print format builder was not found');
    }

    const layout = await prisma.print_format_builder.update({
      where: { id },
      data: {
        ...(payload.name !== undefined && { name: payload.name }),
        ...(payload.business_unit_id !== undefined && {
          business_unit_id: payload.business_unit_id ?? null,
        }),
        ...(payload.font_family !== undefined && { font_family: payload.font_family }),
        ...(payload.format_type !== undefined && { format_type: payload.format_type }),
        ...(payload.paper_size !== undefined && { paper_size: payload.paper_size }),
        ...(payload.paper_width !== undefined && { paper_width: payload.paper_width }),
        ...(payload.paper_height !== undefined && { paper_height: payload.paper_height }),
        ...(payload.elements !== undefined && { html_content: htmlContent }),
        ...(payload.elements !== undefined && { elements: payload.elements }),
        ...(payload.is_active !== undefined && { is_active: payload.is_active }),
      },
      select: {
        id: true,
        name: true,
        business_unit_id: true,
        font_family: true,
        format_type: true,
        html_content: true,
        elements: true,
        is_active: true,
        created_at: true,
        updated_at: true,
      },
    });

    return layout;
  }

  async deletePrintFormatBuilder(id: number) {
    // Check if layout exists and belongs to organization
    const existing = await prisma.print_format_builder.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existing) {
      throw new Error('Print format builder was not found');
    }

    await prisma.print_format_builder.update({
      where: { id },
      data: {
        is_deleted: true,
      },
    });

    return { message: 'Print format builder deleted successfully' };
  }

  async exportHtmlByLayoutId(id: number): Promise<string | null> {
    const layout = await this.getPrintFormatBuilderById(id);
    return (layout as any).html_content || null;
  }

  async exportSdkByLayoutId(id: number): Promise<string | null> {
    const layout = await this.getPrintFormatBuilderById(id);
    return (layout as any).sdk_content || null;
  }

  async getReservationPrintData(transactionId: number) {
    return getReservationPrintData(transactionId);
  }

  async generatePreviewHTML( layout: any,elements: any[],reservationData : any){
    const htmlTemplate = await generateHTMLTemplate({layout, elements});
    // Fill template with actual data if available
    const html = await fillHTMLTemplate({
        template: htmlTemplate,
        reservationData,
    });
    return html;
  }
}
