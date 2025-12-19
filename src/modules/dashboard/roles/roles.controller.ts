import { Request, Response } from 'express';

import { RolesService } from './roles.service';
import { RolePayload, UpdateRolePayload } from './roles.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const rolesService = new RolesService();

export class RolesController {
  async getAllRoles(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const {
        page = 1,
        limit,
        search,
        is_all,
        sort = 'created_at:desc',
        is_limited,
        business_unit_id,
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
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getRoleById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const role = await rolesService.getRoleById(Number(id));
      res.success(role, 'Role found successfully');
    } catch (error) {
      console.log('getRoleById error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createRole(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const rolePayload: RolePayload = req.body;
      console.log('rolePayload ====>', req.user);
      const organization_id = req.user.data_scope.organization;
      const role = await rolesService.createRole(rolePayload, organization_id);
      res.created(role, 'Role created successfully');
    } catch (error) {
      console.log('createRole error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateRole(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const rolePayload: UpdateRolePayload = req.body;
      const organization_id = req.user.data_scope.organization;
      const role = await rolesService.updateRole(Number(id), rolePayload, organization_id);
      res.success(role, 'Role updated successfully');
    } catch (error) {
      console.log('updateRole error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteRole(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const organization_id = req.user.data_scope.organization;
      const role = await rolesService.deleteRole(Number(id), organization_id);
      res.success(role, 'Role deleted successfully');
    } catch (error) {
      console.log('deleteRole error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}
