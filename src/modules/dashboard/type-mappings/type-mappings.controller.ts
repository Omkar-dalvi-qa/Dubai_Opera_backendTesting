import { Request, Response } from 'express';

import { TypeMappingService } from './type-mappings.service';

const typeMappingService = new TypeMappingService();

export class TypeMappingController {
  async getAllTypeMappings(_req: Request, res: Response): Promise<void> {
    try {
      const typeMappings = await typeMappingService.getAllTypeMappings();

      res.success(typeMappings, 'Type mappings fetched successfully');
    } catch (error) {
      console.log('getAllTypeMappings error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateTypeMapping(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const typeMappingData: any = req.body;
      const typeMapping = await typeMappingService.updateTypeMapping(String(id), typeMappingData);
      res.success(typeMapping, 'Type mapping updated successfully');
    } catch (error) {
      console.log('updateTypeMapping error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}
