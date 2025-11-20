import { Request, Response } from 'express';

import { OrganizationsService } from './organizations.service';
import { OrganizationPayload, UpdateOrganizationPayload } from './organizations.types';
// import {
//   createdResponse,
//   errorResponse,
//   paginatedResponse,
//   successResponse,
// } from '@/utils/response';

const organizationsService = new OrganizationsService();

export class OrganizationsController {
  async getAllOrganizations(req: Request, res: Response): Promise<void> {
    try {
      const {
        page = 1,
        limit,
        search,
        is_all,
        sort = 'created_at:desc',
        is_limited,
      } = req.query;

      const { organizations, total } = await organizationsService.getAllOrganizations({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sort: String(sort),
        is_limited: Boolean(is_limited),
      });

      if (is_all) {
        res.success(
          organizations.data,
          'Organizations fetched successfully'
        )
      } else {
        res.paginated(
          organizations,
          Number(page),
          Number(limit),
          Number(total),
          'Organizations fetched successfully',
        );
      }
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getOrganizationById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const organization = await organizationsService.getOrganizationById(String(id));
      res.success(organization, 'Organization found successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createOrganization(req: Request, res: Response): Promise<void> {
    try {
      const payload: OrganizationPayload = req.body;
      const organization = await organizationsService.createOrganization(payload);
      res.created(organization, 'Organization created successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateOrganization(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateOrganizationPayload = req.body;
      const organization = await organizationsService.updateOrganization(String(id), payload);
      res.success(organization, 'Organization updated successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteOrganization(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const organization = await organizationsService.deleteOrganization(String(id));
      res.success(organization, 'Organization deleted successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}

