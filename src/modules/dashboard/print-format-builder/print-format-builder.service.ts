import { prisma } from '../../../config/prisma';
import {
  GetAllPrintFormatBuildersParams,
  CreatePrintFormatBuilderPayload,
  UpdatePrintFormatBuilderPayload,
} from './print-format-builder.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { getReservationPrintData, generateHTMLTemplate, fillHTMLTemplate } from '@/utils/print.service';

export class PrintFormatBuilderService {
  async getAllPrintFormatBuilders(params: GetAllPrintFormatBuildersParams) {
    const { page, limit, search, sort, is_all, is_active } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query: { search, sort },
      searchFields: [{ field: 'name' }],
      filterFields: [{ key: 'is_active', field: 'is_active', type: 'boolean' }],
      sortFields: [
        { key: 'name', field: 'name' },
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
      business_unit_id: true,
      font_family: true,
      format_type: true,
      html_content: true,
      pdf_content: true,
      sdk_content: true,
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

    return {
      data: layouts,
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
        pdf_content: true,
        sdk_content: true,
        elements: true,
        is_active: true,
        created_at: true,
        updated_at: true,
      },
    });

    if (!layout) {
      throw new Error('Print format builder not found');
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
        pdf_content: payload.pdf_content,
        sdk_content: payload.sdk_content,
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
        pdf_content: true,
        sdk_content: true,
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
      throw new Error('Print format builder not found');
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
        ...(payload.pdf_content !== undefined && { pdf_content: payload.pdf_content }),
        ...(payload.sdk_content !== undefined && { sdk_content: payload.sdk_content }),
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
        pdf_content: true,
        sdk_content: true,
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
      throw new Error('Print format builder not found');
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
