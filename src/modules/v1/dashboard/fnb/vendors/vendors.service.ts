import { prisma } from '@/config/prisma';
import type { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { organizationId } from '../fnb-scope';

export class FnbVendorsService {
  async listVendors(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    return prisma.fnd_vendor.findMany({
      where: { organization_id, is_deleted: false },
      orderBy: { id: 'desc' },
    });
  }

  async createVendor(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const body = req.body as Record<string, unknown>;
    return prisma.fnd_vendor.create({
      data: {
        organization_id,
        code: body['code'] != null ? String(body['code']) : null,
        name: String(body['name'] ?? ''),
        email: body['email'] != null ? String(body['email']) : null,
        phone: body['phone'] != null ? String(body['phone']) : null,
        address: body['address'] != null ? String(body['address']) : null,
        tax_id: body['tax_id'] != null ? String(body['tax_id']) : null,
        is_active: body['is_active'] !== false,
        is_deleted: false,
      },
    });
  }

  async getVendorById(req: AuthenticatedRequest, id: number) {
    const organization_id = organizationId(req);
    const row = await prisma.fnd_vendor.findFirst({ where: { id, organization_id, is_deleted: false } });
    if (!row) throw new Error('Vendor was not found');
    return row;
  }

  async updateVendor(req: AuthenticatedRequest, id: number) {
    await this.getVendorById(req, id);
    const body = req.body as Record<string, unknown>;
    return prisma.fnd_vendor.update({
      where: { id },
      data: {
        code: body['code'] !== undefined ? (body['code'] == null ? null : String(body['code'])) : undefined,
        name: body['name'] !== undefined ? String(body['name']) : undefined,
        email: body['email'] !== undefined ? (body['email'] == null ? null : String(body['email'])) : undefined,
        phone: body['phone'] !== undefined ? (body['phone'] == null ? null : String(body['phone'])) : undefined,
        address: body['address'] !== undefined ? (body['address'] == null ? null : String(body['address'])) : undefined,
        tax_id: body['tax_id'] !== undefined ? (body['tax_id'] == null ? null : String(body['tax_id'])) : undefined,
        is_active: body['is_active'] !== undefined ? Boolean(body['is_active']) : undefined,
        is_deleted: body['is_deleted'] !== undefined ? Boolean(body['is_deleted']) : undefined,
      },
    });
  }

  async listRawMaterialVendors(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const q = req.query as Record<string, string | string[] | undefined>;
    const rmRaw = q['raw_material_id'];
    const rmId = rmRaw === undefined ? undefined : Number(Array.isArray(rmRaw) ? rmRaw[0] : rmRaw);
    return prisma.fnd_raw_material_vendor.findMany({
      where: {
        organization_id,
        is_deleted: false,
        ...(Number.isFinite(rmId) ? { raw_material_id: rmId } : {}),
      },
      orderBy: { id: 'desc' },
    });
  }

  async createRawMaterialVendor(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const body = req.body as Record<string, unknown>;
    return prisma.fnd_raw_material_vendor.create({
      data: {
        organization_id,
        raw_material_id: Number(body['raw_material_id']),
        vendor_id: Number(body['vendor_id']),
        business_unit_id: body['business_unit_id'] != null ? Number(body['business_unit_id']) : null,
        is_default: body['is_default'] === true,
        is_active: body['is_active'] !== false,
        is_deleted: false,
      },
    });
  }

  async updateRawMaterialVendor(req: AuthenticatedRequest, id: number) {
    const organization_id = organizationId(req);
    const row = await prisma.fnd_raw_material_vendor.findFirst({
      where: { id, organization_id, is_deleted: false },
    });
    if (!row) throw new Error('Raw material vendor link was not found');
    const body = req.body as Record<string, unknown>;
    return prisma.fnd_raw_material_vendor.update({
      where: { id },
      data: {
        business_unit_id:
          body['business_unit_id'] !== undefined
            ? body['business_unit_id'] == null
              ? null
              : Number(body['business_unit_id'])
            : undefined,
        is_default: body['is_default'] !== undefined ? Boolean(body['is_default']) : undefined,
        is_active: body['is_active'] !== undefined ? Boolean(body['is_active']) : undefined,
        is_deleted: body['is_deleted'] !== undefined ? Boolean(body['is_deleted']) : undefined,
      },
    });
  }

  async listVendorRates(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const q = req.query as Record<string, string | string[] | undefined>;
    const linkRaw = q['raw_material_vendor_id'];
    const linkId = linkRaw === undefined ? undefined : Number(Array.isArray(linkRaw) ? linkRaw[0] : linkRaw);
    return prisma.fnd_vendor_rate.findMany({
      where: {
        is_deleted: false,
        raw_material_vendor: {
          organization_id,
          is_deleted: false,
          ...(Number.isFinite(linkId) ? { id: linkId as number } : {}),
        },
      },
      orderBy: { id: 'desc' },
    });
  }

  async createVendorRate(req: AuthenticatedRequest) {
    const organization_id = organizationId(req);
    const body = req.body as Record<string, unknown>;
    const linkId = Number(body['raw_material_vendor_id']);
    const link = await prisma.fnd_raw_material_vendor.findFirst({
      where: { id: linkId, organization_id, is_deleted: false },
    });
    if (!link) throw new Error('Raw material vendor link was not found');
    return prisma.fnd_vendor_rate.create({
      data: {
        raw_material_vendor_id: linkId,
        uom_id: Number(body['uom_id']),
        rate: Number(body['rate']),
        effective_from: body['effective_from'] != null ? new Date(String(body['effective_from'])) : null,
        effective_to: body['effective_to'] != null ? new Date(String(body['effective_to'])) : null,
        is_active: body['is_active'] !== false,
        is_deleted: false,
      },
    });
  }

  async updateVendorRate(req: AuthenticatedRequest, id: number) {
    const body = req.body as Record<string, unknown>;
    const row = await prisma.fnd_vendor_rate.findFirst({ where: { id, is_deleted: false } });
    if (!row) throw new Error('Vendor rate was not found');
    const link = await prisma.fnd_raw_material_vendor.findFirst({
      where: { id: row.raw_material_vendor_id, organization_id: organizationId(req), is_deleted: false },
    });
    if (!link) throw new Error('Vendor rate was not found');
    return prisma.fnd_vendor_rate.update({
      where: { id },
      data: {
        uom_id: body['uom_id'] !== undefined ? Number(body['uom_id']) : undefined,
        rate: body['rate'] !== undefined ? Number(body['rate']) : undefined,
        effective_from:
          body['effective_from'] !== undefined
            ? body['effective_from'] == null
              ? null
              : new Date(String(body['effective_from']))
            : undefined,
        effective_to:
          body['effective_to'] !== undefined
            ? body['effective_to'] == null
              ? null
              : new Date(String(body['effective_to']))
            : undefined,
        is_active: body['is_active'] !== undefined ? Boolean(body['is_active']) : undefined,
        is_deleted: body['is_deleted'] !== undefined ? Boolean(body['is_deleted']) : undefined,
      },
    });
  }
}
