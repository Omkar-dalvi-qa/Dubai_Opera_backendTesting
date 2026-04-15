import { NextFunction, Response } from 'express';

import { EmploymentTypeService } from './employment-type.service';
import { CreateEmploymentTypePayload, UpdateEmploymentTypePayload } from './employment-type.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import {
  deleteDetailAndInvalidateList,
  deleteManyDetailsAndInvalidateList,
  getOrSetDetailCache,
  getOrSetListCache,
  setDetailAndInvalidateList,
} from '@/utils/controllerCache';

const employmentTypeService = new EmploymentTypeService();
const EMPLOYMENT_TYPE_LIST_CACHE_PREFIX = 'employment-types:list:';
const EMPLOYMENT_TYPE_DETAILS_CACHE_PREFIX = 'employment-types:detail:';

export class EmploymentTypeController {
  async getAllEmploymentTypes(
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

      const { data: result } = await getOrSetListCache<{ employmentTypes: any; total: number }>(
        EMPLOYMENT_TYPE_LIST_CACHE_PREFIX,
        { ...(req.query as Record<string, unknown>), organization_id },
        () => employmentTypeService.getAllEmploymentTypes(req.query, organization_id),
      );

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(result.employmentTypes.data, 'Employment types fetched successfully');
      } else {
        res.paginated(
          result.employmentTypes,
          Number(page),
          Number(limit),
          Number(result.total),
          'Employment types fetched successfully',
        );
      }
    } catch (error) {
      console.log('getAllEmploymentTypes error:', error);
      next(error);
    }
  }

  async getEmploymentTypeById(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    const { id } = req.params;
    try {
      const organization_id = req.user?.data_scope?.organization;

      if (!organization_id) {
        res.fail('User is not assigned to any organization');
        return;
      }

      const { data: employmentType } = await getOrSetDetailCache<Record<string, unknown>>(
        EMPLOYMENT_TYPE_DETAILS_CACHE_PREFIX,
        { id, organization_id },
        () => employmentTypeService.getEmploymentTypeById(Number(id), organization_id),
      );
      res.success(employmentType, 'Employment type found successfully');
    } catch (error) {
      console.log('getEmploymentTypeById error:', error);
      next(error);
    }
  }

  async createEmploymentType(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const organization_id = req.user?.data_scope?.organization;

      if (!organization_id) {
        res.fail('User is not assigned to any organization');
        return;
      }

      const employmentTypeData: CreateEmploymentTypePayload = req.body;
      const employmentType = await employmentTypeService.createEmploymentType(
        employmentTypeData,
        organization_id,
      );
      await setDetailAndInvalidateList(
        EMPLOYMENT_TYPE_DETAILS_CACHE_PREFIX,
        EMPLOYMENT_TYPE_LIST_CACHE_PREFIX,
        { id: employmentType.id, organization_id },
        employmentType,
      );
      res.created(employmentType, 'Employment type created successfully');
    } catch (error) {
      console.log('createEmploymentType error:', error);
      next(error);
    }
  }

  async updateEmploymentType(req: AuthenticatedRequest, res: Response, next: NextFunction) {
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
      await setDetailAndInvalidateList(
        EMPLOYMENT_TYPE_DETAILS_CACHE_PREFIX,
        EMPLOYMENT_TYPE_LIST_CACHE_PREFIX,
        { id, organization_id },
        employmentType,
      );
      res.success(employmentType, 'Employment type updated successfully');
    } catch (error) {
      console.log('updateEmploymentType error:', error);
      next(error);
    }
  }

  async deleteEmploymentType(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const organization_id = req.user?.data_scope?.organization;

      if (!organization_id) {
        res.fail('User is not assigned to any organization');
        return;
      }

      const { id } = req.params;
      const employmentType = await employmentTypeService.deleteEmploymentType(
        Number(id),
        organization_id,
      );
      await deleteDetailAndInvalidateList(
        EMPLOYMENT_TYPE_DETAILS_CACHE_PREFIX,
        EMPLOYMENT_TYPE_LIST_CACHE_PREFIX,
        { id, organization_id },
      );
      res.success(employmentType, 'Employment type deleted successfully');
    } catch (error) {
      console.log('deleteEmploymentType error:', error);
      next(error);
    }
  }

  async deleteEmploymentTypeBulk(req: AuthenticatedRequest, res: Response, next: NextFunction) {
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

      const result = await employmentTypeService.deleteEmploymentTypeBulk(ids, organization_id);
      await deleteManyDetailsAndInvalidateList(
        EMPLOYMENT_TYPE_DETAILS_CACHE_PREFIX,
        EMPLOYMENT_TYPE_LIST_CACHE_PREFIX,
        ids.map((employmentTypeId) => ({ id: employmentTypeId, organization_id })),
      );
      res.success(
        result,
        `Employment type(s) deleted successfully (${result.count} deleted)`,
      );
    } catch (error) {
      console.log('deleteEmploymentTypeBulk error:', error);
      next(error);
    }
  }
}
