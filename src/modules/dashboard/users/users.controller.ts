import { Request, Response } from 'express';

import { UsersService } from './users.service';
import { CreateUserPayload, UpdateUserPayload } from './users.types';

const usersService = new UsersService();

export class UsersController {
  async getAllUsers(req: Request, res: Response): Promise<void> {
    try {
      const {
        page = 1,
        limit,
        search,
        is_all,
        sort = 'created_at:desc',
        is_limited,
      } = req.query;

      const { users, total } = await usersService.getAllUsers({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sort: String(sort),
        is_limited: Boolean(is_limited),
      });

      if (is_all) {
        res.success(
          users.data,
          'Users fetched successfully'
        )
      } else {
        res.paginated(
          users,
          Number(page),
          Number(limit),
          Number(total),
          'Users fetched successfully',
        );
      }
    } catch (error) {
      console.log("getAllUsers error:", error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getUserById(req: Request, res: Response) {
    const { id } = req.params;
    try {
      const user = await usersService.getUserById(String(id));
      res.success(user, 'User found successfully');
    } catch (error) {
      console.log("getUserById error:", error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createUser(req: Request, res: Response) {
    try {
      const userData: CreateUserPayload = req.body;
      const user = await usersService.createUser(userData);
      res.created(user, 'User created successfully');
    } catch (error) {
      console.log("createUser error:", error);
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
      console.log("updateUser error:", error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteUser(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const user = await usersService.deleteUser(String(id));
      res.success(user, 'User deleted successfully');
    } catch (error) {
      console.log("deleteUser error:", error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}
