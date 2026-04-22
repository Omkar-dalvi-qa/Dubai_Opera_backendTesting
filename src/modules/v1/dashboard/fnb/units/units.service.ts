import { prisma } from '@/config/prisma';
import type { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { organizationId } from '../fnb-scope';

export class FnbUnitsService {
  async listUnitsOfMeasurement(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    return prisma.fnb_unit_of_measurement.findMany({
      where: { organization_id, is_deleted: false },
      orderBy: { id: 'desc' },
    });
  }

  async createUnitOfMeasurement(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const body = req.body as Record<string, unknown>;
    return prisma.fnb_unit_of_measurement.create({
      data: {
        organization_id,
        code: String(body['code'] ?? ''),
        name: String(body['name'] ?? ''),
        description: body['description'] != null ? String(body['description']) : null,
        is_active: body['is_active'] !== false,
        is_deleted: false,
      },
    });
  }

  async updateUnitOfMeasurement(req: AuthenticatedRequest, id: number) {
    const organization_id = organizationId(req);
    const row = await prisma.fnb_unit_of_measurement.findFirst({ where: { id, organization_id, is_deleted: false } });
    if (!row) throw new Error('Unit of measurement was not found');
    const body = req.body as Record<string, unknown>;
    return prisma.fnb_unit_of_measurement.update({
      where: { id },
      data: {
        code: body['code'] !== undefined ? String(body['code']) : undefined,
        name: body['name'] !== undefined ? String(body['name']) : undefined,
        description:
          body['description'] !== undefined
            ? body['description'] == null
              ? null
              : String(body['description'])
            : undefined,
        is_active: body['is_active'] !== undefined ? Boolean(body['is_active']) : undefined,
        is_deleted: body['is_deleted'] !== undefined ? Boolean(body['is_deleted']) : undefined,
      },
    });
  }

  async listUnitConversions(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    return prisma.fnb_unit_conversion.findMany({ where: { organization_id, is_deleted: false } });
  }

  async createUnitConversion(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const body = req.body as Record<string, unknown>;
    return prisma.fnb_unit_conversion.create({
      data: {
        organization_id,
        from_uom_id: Number(body['from_uom_id']),
        to_uom_id: Number(body['to_uom_id']),
        factor: Number(body['factor']),
        is_active: body['is_active'] !== false,
        is_deleted: false,
      },
    });
  }

  async updateUnitConversion(req: AuthenticatedRequest, id: number) {
    const organization_id = organizationId(req);
    const row = await prisma.fnb_unit_conversion.findFirst({ where: { id, organization_id, is_deleted: false } });
    if (!row) throw new Error('Unit conversion was not found');
    const body = req.body as Record<string, unknown>;
    return prisma.fnb_unit_conversion.update({
      where: { id },
      data: {
        from_uom_id: body['from_uom_id'] !== undefined ? Number(body['from_uom_id']) : undefined,
        to_uom_id: body['to_uom_id'] !== undefined ? Number(body['to_uom_id']) : undefined,
        factor: body['factor'] !== undefined ? Number(body['factor']) : undefined,
        is_active: body['is_active'] !== undefined ? Boolean(body['is_active']) : undefined,
        is_deleted: body['is_deleted'] !== undefined ? Boolean(body['is_deleted']) : undefined,
      },
    });
  }
}
