import { Request, Response } from 'express';

import { RolesService } from './roles.service';
import { RolePayload, UpdateRolePayload } from './roles.types';
import {
  createdResponse,
  errorResponse,
  paginatedResponse,
  successResponse,
} from '@/utils/response';

const rolesService = new RolesService();

export class RolesController {
  async getAllRoles(req: Request, res: Response): Promise<void> {
    try {
      const {
        page = 1,
        limit = 10,
        search = '',
        is_all = false,
        sortBy = 'created_at',
        sortOrder = 'desc',
      } = req.query;

      const { roles, total } = await rolesService.getAllRoles({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sortBy: String(sortBy),
        sortOrder: String(sortOrder) as 'asc' | 'desc',
      });

      paginatedResponse(
        res,
        roles,
        Number(page),
        Number(limit),
        Number(total),
        'Roles fetched successfully',
      );
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async getRoleById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const role = await rolesService.getRoleById(String(id));
      successResponse(res, role, 'Role found successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async createRole(req: Request, res: Response): Promise<void> {
    try {
      const rolePayload: RolePayload = req.body;
      const role = await rolesService.createRole(rolePayload);
      createdResponse(res, role, 'Role created successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async updateRole(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const rolePayload: UpdateRolePayload = req.body;
      const role = await rolesService.updateRole(String(id), rolePayload);
      successResponse(res, role, 'Role updated successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async deleteRole(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const role = await rolesService.deleteRole(String(id));
      successResponse(res, role, 'Role deleted successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }
}
