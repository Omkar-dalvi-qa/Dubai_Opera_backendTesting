import { Request, Response } from 'express';

import { OrganizationsService } from './organizations.service';
import { OrganizationPayload, UpdateOrganizationPayload } from './organizations.types';
import {
  createdResponse,
  errorResponse,
  paginatedResponse,
  successResponse,
} from '@/utils/response';

const organizationsService = new OrganizationsService();

export class OrganizationsController {
  async getAllOrganizations(req: Request, res: Response): Promise<void> {
    try {
      const {
        page = 1,
        limit = 10,
        search = '',
        is_all = false,
        sortBy = 'created_at',
        sortOrder = 'desc',
      } = req.query;

      const { organizations, total } = await organizationsService.getAllOrganizations({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sortBy: String(sortBy),
        sortOrder: String(sortOrder) as 'asc' | 'desc',
      });

      paginatedResponse(
        res,
        organizations,
        Number(page),
        Number(limit),
        Number(total),
        'Organizations fetched successfully',
      );
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async getOrganizationById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const organization = await organizationsService.getOrganizationById(String(id));
      successResponse(res, organization, 'Organization found successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async createOrganization(req: Request, res: Response): Promise<void> {
    try {
      const payload: OrganizationPayload = req.body;
      const organization = await organizationsService.createOrganization(payload);
      createdResponse(res, organization, 'Organization created successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async updateOrganization(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateOrganizationPayload = req.body;
      const organization = await organizationsService.updateOrganization(String(id), payload);
      successResponse(res, organization, 'Organization updated successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async deleteOrganization(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const organization = await organizationsService.deleteOrganization(String(id));
      successResponse(res, organization, 'Organization deleted successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }
}

