import { Response } from 'express';

import { DesignationService } from './designation.service';
import { CreateDesignationPayload, UpdateDesignationPayload } from './designation.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const designationService = new DesignationService();

export class DesignationController {
  async getAllDesignations(req: AuthenticatedRequest, res: Response): Promise<void> {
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
        res.success(
          designations.data,
          'Designations fetched successfully'
        );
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
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getDesignationById(req: AuthenticatedRequest, res: Response) {
    const { id } = req.params;
    try {
      const organization_id = req.user?.data_scope?.organization;
      
      if (!organization_id) {
        res.fail('User is not assigned to any organization');
        return;
      }

      const designation = await designationService.getDesignationById(String(id), organization_id);
      res.success(designation, 'Designation found successfully');
    } catch (error) {
      console.log('getDesignationById error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createDesignation(req: AuthenticatedRequest, res: Response) {
    try {
      const organization_id = req.user?.data_scope?.organization;
      
      if (!organization_id) {
        res.fail('User is not assigned to any organization');
        return;
      }

      const designationData: CreateDesignationPayload = req.body;
      const designation = await designationService.createDesignation(designationData, organization_id);
      res.created(designation, 'Designation created successfully');
    } catch (error) {
      console.log('createDesignation error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateDesignation(req: AuthenticatedRequest, res: Response) {
    try {
      const organization_id = req.user?.data_scope?.organization;
      
      if (!organization_id) {
        res.fail('User is not assigned to any organization');
        return;
      }

      const { id } = req.params;
      const designationData: UpdateDesignationPayload = req.body;
      const designation = await designationService.updateDesignation(
        String(id),
        designationData,
        organization_id,
      );
      res.success(designation, 'Designation updated successfully');
    } catch (error) {
      console.log('updateDesignation error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteDesignation(req: AuthenticatedRequest, res: Response) {
    try {
      const organization_id = req.user?.data_scope?.organization;
      
      if (!organization_id) {
        res.fail('User is not assigned to any organization');
        return;
      }

      const { id } = req.params;
      const designation = await designationService.deleteDesignation(String(id), organization_id);
      res.success(designation, 'Designation deleted successfully');
    } catch (error) {
      console.log('deleteDesignation error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}

