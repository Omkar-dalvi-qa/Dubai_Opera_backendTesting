import { Request, Response, NextFunction } from 'express';

import { RolesService } from './roles.service';
import { RolePayload, UpdateRolePayload } from './roles.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { parseBoolean } from '@/utils/commonFunctions';

const rolesService = new RolesService();

export class RolesController {
  async getAllRoles(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const {
        page = 1,
        limit,
        search,
        is_all,
        sort = 'created_at:desc',
        is_limited,
        business_unit_id,
        is_active,
      } = req.query;

      const user = req.user;

      const { roles, total } = await rolesService.getAllRoles(
        {
          page: Number(page),
          limit: Number(limit),
          search: String(search),
          is_all: Boolean(is_all),
          sort: String(sort),
          is_limited: Boolean(is_limited),
          business_unit_id: business_unit_id ? Number(business_unit_id) : undefined,
          is_active: parseBoolean(is_active),
        },
        user,
      );

      if (is_all) {
        res.success(roles.data, 'Roles fetched successfully');
      } else {
        res.paginated(
          roles,
          Number(page),
          Number(limit),
          Number(total),
          'Roles fetched successfully',
        );
      }
    } catch (error) {
      console.log('getAllRoles error:', error);
      next(error);
    }
  }

  async getRoleById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const role = await rolesService.getRoleById(Number(id));
      res.success(role, 'Role found successfully');
    } catch (error) {
      console.log('getRoleById error:', error);
      next(error);
    }
  }

  async createRole(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const rolePayload: RolePayload = req.body;
      console.log('rolePayload ====>', req.user);
      const organization_id = req.user.data_scope.organization;
      const role = await rolesService.createRole(rolePayload, organization_id);
      res.created(role, 'Role created successfully');
    } catch (error) {
      console.log('createRole error:', error);
      next(error);
    }
  }

  async updateRole(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const rolePayload: UpdateRolePayload = req.body;
      const organization_id = req.user.data_scope.organization;
      const role = await rolesService.updateRole(Number(id), rolePayload, organization_id);
      res.success(role, 'Role updated successfully');
    } catch (error) {
      console.log('updateRole error:', error);
      next(error);
    }
  }

  async deleteRole(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const organization_id = req.user.data_scope.organization;
      const role = await rolesService.deleteRole(Number(id), organization_id);
      res.success(role, 'Role deleted successfully');
    } catch (error) {
      console.log('deleteRole error:', error);
      next(error);
    }
  }

  async deleteRoleBulk(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const idsParam = req.query['ids'] as string;
      const ids = idsParam
        .split(',')
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => !Number.isNaN(n));
      if (!ids.length) {
        throw new Error('Valid ids are required');
      }
      const organization_id = req.user.data_scope.organization;
      const result = await rolesService.deleteRoleBulk(ids, organization_id);
      res.success(result, `Role(s) deleted successfully (${result.count} deleted)`);
    } catch (error) {
      console.log('deleteRoleBulk error:', error);
      next(error);
    }
  }
}
