import { prisma } from '../../../config/prisma';
import {
  GetAllPrintFormatBuildersParams,
  CreatePrintFormatBuilderPayload,
  UpdatePrintFormatBuilderPayload,
} from './print-format-builder.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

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
    const layout = await prisma.print_format_builder.create({
      data: {
        name: payload.name,
        business_unit_id: payload.business_unit_id ?? null,
        html_content: payload.html_content,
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
        ...(payload.html_content !== undefined && { html_content: payload.html_content }),
        ...(payload.pdf_content !== undefined && { pdf_content: payload.pdf_content }),
        ...(payload.sdk_content !== undefined && { sdk_content: payload.sdk_content }),
        ...(payload.elements !== undefined && { elements: payload.elements }),
        ...(payload.is_active !== undefined && { is_active: payload.is_active }),
      },
      select: {
        id: true,
        name: true,
        business_unit_id: true,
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

  async getReservationPrintData(reservationId: number) {
    // Fetch reservation with items and related product & business unit
    const reservation = await prisma.reservation.findFirst({
      where: {
        id: reservationId,
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        customer_name: true,
        email: true,
        phone: true,
        sub_total: true,
        tax_amount: true,
        discount_amount: true,
        grand_total: true,
        reservation_items: {
          where: {
            is_deleted: false,
            is_active: true,
          },
          select: {
            quantity: true,
            unit_price: true,
            total_price: true,
            product: {
              select: {
                name: true,
                business_unit: {
                  select: {
                    id: true,
                    name: true,
                    organization_id: true,
                  },
                },
              },
            },
            ticket_class: {
              select: {
                name: true,
              },
            },
            ticket_type: {
              select: {
                name: true,
              },
            },
          },
        },
      },
    });

    if (!reservation) {
      throw new Error('Reservation not found');
    }

    const firstItem = reservation.reservation_items[0];
    const productName = firstItem?.product?.name ?? null;
    const businessUnitName = firstItem?.product?.business_unit?.name ?? null;
    const businessUnitId = firstItem?.product?.business_unit?.id ?? null;

    const items = reservation.reservation_items.map(item => ({
      product_name: item.product?.name ?? null,
      ticket_class_name: item.ticket_class?.name ?? null,
      ticket_type_name: item.ticket_type?.name ?? null,
      quantity: item.quantity,
      unit_price: item.unit_price,
      total_price: item.total_price,
    }));

    return {
      reservation_id: reservation.id,
      customer_name: reservation.customer_name,
      email: reservation.email,
      phone: reservation.phone,
      product_name: productName,
      business_unit_id: businessUnitId,
      business_unit_name: businessUnitName,
      sub_total: reservation.sub_total,
      tax_amount: reservation.tax_amount,
      discount_amount: reservation.discount_amount,
      grand_total: reservation.grand_total,
      items,
    };
  }
}
