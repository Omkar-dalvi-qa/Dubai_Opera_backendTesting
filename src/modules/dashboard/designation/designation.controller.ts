import { NextFunction, Response } from 'express';

import { DesignationService } from './designation.service';
import { CreateDesignationPayload, UpdateDesignationPayload } from './designation.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const designationService = new DesignationService();

export class DesignationController {
  async getAllDesignations(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const organization_id = req.user?.data_scope?.organization;

      if (!organization_id) {
        res.fail('User is not assigned to any organization');
        return;
      }

      const { designations, total } = await designationService.getAllDesignations(
        req.query,
        organization_id,
      );

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(designations.data, 'Designations fetched successfully');
      } else {
        res.paginated(
          designations,
          Number(page),
          Number(limit),
          Number(total),
          'Designations fetched successfully',
        );
      }
    } catch (error) {
      console.log('getAllDesignations error:', error);
      next(error);
    }
  }

  async getDesignationById(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    const { id } = req.params;
    try {
      const organization_id = req.user?.data_scope?.organization;

      if (!organization_id) {
        res.fail('User is not assigned to any organization');
        return;
      }

      const designation = await designationService.getDesignationById(Number(id), organization_id);
      res.success(designation, 'Designation found successfully');
    } catch (error) {
      console.log('getDesignationById error:', error);
      next(error);
    }
  }

  async createDesignation(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const organization_id = req.user?.data_scope?.organization;

      if (!organization_id) {
        res.fail('User is not assigned to any organization');
        return;
      }

      const designationData: CreateDesignationPayload = req.body;
      const designation = await designationService.createDesignation(
        designationData,
        organization_id,
      );
      res.created(designation, 'Designation created successfully');
    } catch (error) {
      console.log('createDesignation error:', error);
      next(error);
    }
  }

  async updateDesignation(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const organization_id = req.user?.data_scope?.organization;

      if (!organization_id) {
        res.fail('User is not assigned to any organization');
        return;
      }

      const { id } = req.params;
      const designationData: UpdateDesignationPayload = req.body;
      const designation = await designationService.updateDesignation(
        Number(id),
        designationData,
        organization_id,
      );
      res.success(designation, 'Designation updated successfully');
    } catch (error) {
      console.log('updateDesignation error:', error);
      next(error);
    }
  }

  async deleteDesignation(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const organization_id = req.user?.data_scope?.organization;

      if (!organization_id) {
        res.fail('User is not assigned to any organization');
        return;
      }

      const { id } = req.params;
      const designation = await designationService.deleteDesignation(Number(id), organization_id);
      res.success(designation, 'Designation deleted successfully');
    } catch (error) {
      console.log('deleteDesignation error:', error);
      next(error);
    }
  }

  async deleteDesignationBulk(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const organization_id = req.user?.data_scope?.organization;

      if (!organization_id) {
        res.fail('User is not assigned to any organization');
        return;
      }

      const idsParam = req.query['ids'] as string;
      const ids = idsParam
        .split(',')
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => !Number.isNaN(n));
      if (!ids.length) {
        throw new Error('Valid ids are required');
      }

      const result = await designationService.deleteDesignationBulk(ids, organization_id);
      res.success(result, `Designation(s) deleted successfully (${result.count} deleted)`);
    } catch (error) {
      console.log('deleteDesignationBulk error:', error);
      next(error);
    }
  }
}
