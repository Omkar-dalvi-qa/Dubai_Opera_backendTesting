import { Request, Response } from 'express';

import { TypeMappingService } from './type-mappings.service';
import { TicketTypeClassPayload, UpdateTicketTypeClassPayload } from './type-mappings.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const typeMappingService = new TypeMappingService();

export class TypeMappingController {
  async getAllTypeMappings(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const {
        page = 1,
        limit,
        search,
        is_all,
        sort = 'created_at:desc',
        is_limited,
        ticket_type_id,
        ticket_class_id,
        business_unit_id,
        location_id,
        sub_location_id,
      } = req.query;

      const organization_id = req.user.data_scope.organization;

      const { typeMappings, total } = await typeMappingService.getAllTypeMappings(
        {
          page: Number(page),
          limit: Number(limit),
          search: String(search),
          is_all: Boolean(is_all),
          sort: String(sort),
          is_limited: Boolean(is_limited),
          ticket_type_id: ticket_type_id ? String(ticket_type_id) : null,
          ticket_class_id: ticket_class_id ? String(ticket_class_id) : null,
          business_unit_id: business_unit_id ? String(business_unit_id) : null,
          location_id: location_id ? String(location_id) : null,
          sub_location_id: sub_location_id ? String(sub_location_id) : null,
        },
        organization_id
      );

      if (is_all) {
        res.success(typeMappings.data, 'Type mappings fetched successfully');
      } else {
        res.paginated(
          typeMappings,
          Number(page),
          Number(limit),
          Number(total),
          'Type mappings fetched successfully',
        );
      }
    } catch (error) {
      console.log('getAllTypeMappings error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getTypeMappingById(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const organization_id = req.user.data_scope.organization;
      const typeMapping = await typeMappingService.getTypeMappingById(String(id), organization_id);
      res.success(typeMapping, 'Type mapping found successfully');
    } catch (error) {
      console.log('getTypeMappingById error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createTypeMapping(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const payload: TicketTypeClassPayload = req.body;
      const organization_id = req.user.data_scope.organization;
      const typeMapping = await typeMappingService.createTypeMapping(payload, organization_id);
      res.created(typeMapping, 'Type mapping created successfully');
    } catch (error) {
      console.log('createTypeMapping error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateTypeMapping(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateTicketTypeClassPayload = req.body;
      const organization_id = req.user.data_scope.organization;
      const typeMapping = await typeMappingService.updateTypeMapping(
        String(id),
        payload,
        organization_id
      );
      res.success(typeMapping, 'Type mapping updated successfully');
    } catch (error) {
      console.log('updateTypeMapping error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteTypeMapping(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const organization_id = req.user.data_scope.organization;
      const typeMapping = await typeMappingService.deleteTypeMapping(String(id), organization_id);
      res.success(typeMapping, 'Type mapping deleted successfully');
    } catch (error) {
      console.log('deleteTypeMapping error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}
