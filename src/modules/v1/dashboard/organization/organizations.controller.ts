import { Request, Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { OrganizationsService } from './organizations.service';
import { OrganizationPayload, UpdateOrganizationPayload } from './organizations.types';

const organizationsService = new OrganizationsService();

export class OrganizationsController {
  /**
   * Current user's organization scheduler mode: calendar view vs movie timeline vs default grid.
   * See `organization.has_calender_scheduler` and `has_movie_scheduler` (mutually exclusive when set via settings).
   */
  async getSchedulerMode(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const organizationId = req.user?.data_scope?.organization;
      if (organizationId == null) {
        res.unauthorized('Organization context is missing');
        return;
      }
      const mode = await organizationsService.getSchedulerMode(Number(organizationId));
      res.success(mode, 'Scheduler mode fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async getAllOrganizations(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { page = 1, limit, search, is_all, sort = 'created_at:desc', is_limited } = req.query;

      const { organizations, total } = await organizationsService.getAllOrganizations({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sort: String(sort),
        is_limited: Boolean(is_limited),
      });

      if (is_all) {
        res.success(organizations.data, 'Organizations fetched successfully');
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
      next(error);
    }
  }

  async getOrganizationById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const organization = await organizationsService.getOrganizationById(Number(id));
      res.success(organization, 'Organization found successfully');
    } catch (error) {
      next(error);
    }
  }

  async createOrganization(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload: OrganizationPayload = req.body;
      const organization = await organizationsService.createOrganization(payload);
      res.created(organization, 'Organization created successfully');
    } catch (error) {
      next(error);
    }
  }

  async updateOrganization(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateOrganizationPayload = req.body;
      const organization = await organizationsService.updateOrganization(Number(id), payload);
      res.success(organization, 'Organization updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteOrganization(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const organization = await organizationsService.deleteOrganization(Number(id));
      res.success(organization, 'Organization deleted successfully');
    } catch (error) {
      next(error);
    }
  }
}
