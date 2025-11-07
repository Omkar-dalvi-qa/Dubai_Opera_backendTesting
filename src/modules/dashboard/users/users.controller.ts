import { Request, Response } from 'express';

import { UsersService } from './users.service';
import {
  createdResponse,
  errorResponse,
  paginatedResponse,
  successResponse,
} from '@/utils/response';
import { User } from './users.types';

const usersService = new UsersService();

export class UsersController {
  async getAllUsers(req: Request, res: Response): Promise<void> {
    try {
      const {
        page = 1,
        limit = 10,
        search = '',
        is_all = false,
        sortBy = 'created_at',
        sortOrder = 'desc',
      } = req.query;

      const { users, total } = await usersService.getAllUsers({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all) || false,
        sortBy: String(sortBy),
        sortOrder: String(sortOrder) as 'asc' | 'desc',
      });

      paginatedResponse(
        res,
        users,
        Number(page),
        Number(limit),
        Number(total),
        'Users fetched successfully',
      );
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async getUserById(req: Request, res: Response) {
    const { id } = req.params;
    try {
      const user = await usersService.getUserById(String(id));
      successResponse(res, user, 'User found successfully');
    } catch (error) {
      errorResponse(res, 'Internal server error');
    }
  }

  async createUser(req: Request, res: Response) {
    try {
      const userData: User = req.body;
      const user = await usersService.createUser(userData);
      createdResponse(res, user, 'User created successfully');
    } catch (error) {
      errorResponse(res, 'Internal server error');
    }
  }

  async updateUser(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const userData: User = req.body;
      const user = await usersService.updateUser(String(id), userData);
      successResponse(res, user, 'User updated successfully');
    } catch (error) {
      errorResponse(res, 'Internal server error');
    }
  }

  async deleteUser(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const user = await usersService.deleteUser(String(id));
      successResponse(res, user, 'User deleted successfully');
    } catch (error) {
      errorResponse(res, 'Internal server error');
    }
  }
}
