import { Response } from 'express';

import { EmploymentTypeService } from './employment-type.service';
import { CreateEmploymentTypePayload, UpdateEmploymentTypePayload } from './employment-type.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const employmentTypeService = new EmploymentTypeService();

export class EmploymentTypeController {
  async getAllEmploymentTypes(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const organization_id = req.user?.data_scope?.organization;
      
      if (!organization_id) {
        res.fail('User is not assigned to any organization');
        return;
      }

      const { employmentTypes, total } = await employmentTypeService.getAllEmploymentTypes(
        req.query,
        organization_id,
      );

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(
          employmentTypes.data,
          'Employment types fetched successfully'
        );
      } else {
        res.paginated(
          employmentTypes,
          Number(page),
          Number(limit),
          Number(total),
          'Employment types fetched successfully',
        );
      }
    } catch (error) {
      console.log('getAllEmploymentTypes error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getEmploymentTypeById(req: AuthenticatedRequest, res: Response) {
    const { id } = req.params;
    try {
      const organization_id = req.user?.data_scope?.organization;
      
      if (!organization_id) {
        res.fail('User is not assigned to any organization');
        return;
      }

      const employmentType = await employmentTypeService.getEmploymentTypeById(Number(id), organization_id);
      res.success(employmentType, 'Employment type found successfully');
    } catch (error) {
      console.log('getEmploymentTypeById error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createEmploymentType(req: AuthenticatedRequest, res: Response) {
    try {
      const organization_id = req.user?.data_scope?.organization;
      
      if (!organization_id) {
        res.fail('User is not assigned to any organization');
        return;
      }

      const employmentTypeData: CreateEmploymentTypePayload = req.body;
      const employmentType = await employmentTypeService.createEmploymentType(employmentTypeData, organization_id);
      res.created(employmentType, 'Employment type created successfully');
    } catch (error) {
      console.log('createEmploymentType error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateEmploymentType(req: AuthenticatedRequest, res: Response) {
    try {
      const organization_id = req.user?.data_scope?.organization;
      
      if (!organization_id) {
        res.fail('User is not assigned to any organization');
        return;
      }

      const { id } = req.params;
      const employmentTypeData: UpdateEmploymentTypePayload = req.body;
      const employmentType = await employmentTypeService.updateEmploymentType(
        Number(id),
        employmentTypeData,
        organization_id,
      );
      res.success(employmentType, 'Employment type updated successfully');
    } catch (error) {
      console.log('updateEmploymentType error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteEmploymentType(req: AuthenticatedRequest, res: Response) {
    try {
      const organization_id = req.user?.data_scope?.organization;
      
      if (!organization_id) {
        res.fail('User is not assigned to any organization');
        return;
      }

      const { id } = req.params;
      const employmentType = await employmentTypeService.deleteEmploymentType(Number(id), organization_id);
      res.success(employmentType, 'Employment type deleted successfully');
    } catch (error) {
      console.log('deleteEmploymentType error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}

