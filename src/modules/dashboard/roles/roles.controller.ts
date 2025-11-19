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
        limit = 10,
        search = '',
        is_all = false,
        sortBy = 'created_at',
        sortOrder = 'desc',
      } = req.query;

      const user = req.user;

      const { roles, total } = await rolesService.getAllRoles({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sortBy: String(sortBy),
        sortOrder: String(sortOrder) as 'asc' | 'desc',
      }, user);

      res.paginated(
        roles,
        Number(page),
        Number(limit),
        Number(total),
        'Roles fetched successfully',
      );
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getRoleById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const role = await rolesService.getRoleById(String(id));
      res.success(role, 'Role found successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createRole(req: Request, res: Response): Promise<void> {
    try {
      const rolePayload: RolePayload = req.body;
      const role = await rolesService.createRole(rolePayload);
      res.created(role, 'Role created successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateRole(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const rolePayload: UpdateRolePayload = req.body;
      const role = await rolesService.updateRole(String(id), rolePayload);
      res.success(role, 'Role updated successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteRole(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const role = await rolesService.deleteRole(String(id));
      res.success(role, 'Role deleted successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}
