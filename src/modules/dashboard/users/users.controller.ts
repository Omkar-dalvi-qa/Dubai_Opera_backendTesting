import { Request, Response } from 'express';

import { UsersService } from './users.service';
import { CreateUserPayload, UpdateUserPayload } from './users.types';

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

      res.paginated(
        users,
        Number(page),
        Number(limit),
        Number(total),
        'Users fetched successfully',
      );
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getUserById(req: Request, res: Response) {
    const { id } = req.params;
    try {
      const user = await usersService.getUserById(String(id));
      res.success(user, 'User found successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createUser(req: Request, res: Response) {
    try {
      const userData: CreateUserPayload = req.body;
      const user = await usersService.createUser(userData);
      res.created(user, 'User created successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateUser(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const userData: UpdateUserPayload = req.body;
      const user = await usersService.updateUser(String(id), userData);
      res.success(user, 'User updated successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteUser(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const user = await usersService.deleteUser(String(id));
      res.success(user, 'User deleted successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}
