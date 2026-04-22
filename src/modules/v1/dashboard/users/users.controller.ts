import { Request, Response, NextFunction } from 'express';

import { UsersService } from './users.service';
import { CreateUserPayload, UpdateUserPayload, UpdateBookmarkPayload } from './users.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const usersService = new UsersService();

export class UsersController {
  async getAllUsers(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const { users, total } = await usersService.getAllUsers(req.query, req.user);

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(users.data, 'Users fetched successfully');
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
      console.log('getAllUsers error:', error);
      next(error);
    }
  }

  async getOrganisersForSelect(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const organisers = await usersService.getOrganisersForSelect(req.user);
      res.success(organisers, 'Organisers fetched successfully');
    } catch (error) {
      console.log('getOrganisersForSelect error:', error);
      next(error);
    }
  }

  async getUserById(req: Request, res: Response, next: NextFunction) {
    const { id } = req.params;
    try {
      const user = await usersService.getUserById(Number(id));
      res.success(user, 'User found successfully');
    } catch (error) {
      console.log('getUserById error:', error);
      next(error);
    }
  }

  async createUser(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userData: CreateUserPayload = req.body;
      const organization_id = req.user.organization.id;
      const user = await usersService.createUser(userData, organization_id);
      res.created(user, 'User created successfully');
    } catch (error) {
      console.log('createUser error:', error);
      next(error);
    }
  }

  async updateUser(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const userData: UpdateUserPayload = req.body;
      // console.log("userData====>", req.body);
      const organization_id = req.user.organization.id;
      const user = await usersService.updateUser(Number(id), userData, organization_id);
      res.success(user, 'User updated successfully');
    } catch (error) {
      console.log('updateUser error:', error);
      next(error);
    }
  }

  async deleteUser(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const organization_id = req.user.organization.id;
      const user = await usersService.deleteUser(Number(id), organization_id);
      res.success(user, 'User deleted successfully');
    } catch (error) {
      console.log('deleteUser error:', error);
      next(error);
    }
  }

  async deleteUserBulk(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const idsParam = req.query['ids'] as string;
      const ids = idsParam
        .split(',')
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => !Number.isNaN(n))
        .filter((id) => id !== req.user.id);
      if (!ids.length) {
        throw new Error('Valid ids are required');
      }
      const organization_id = req.user.organization.id;
      const result = await usersService.deleteUserBulk(ids, organization_id);
      res.success(result, `User(s) deleted successfully (${result.count} deleted)`);
    } catch (error) {
      console.log('deleteUserBulk error:', error);
      next(error);
    }
  }

  async getBookmark(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user.id;
      const bookmarks = await usersService.getBookmark(userId);
      res.success(bookmarks, 'Bookmarks fetched successfully');
    } catch (error) {
      console.log('getBookmark error:', error);
      next(error);
    }
  }

  async updateBookmark(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const userId = req.user.id;
      const payload: UpdateBookmarkPayload = req.body;
      const bookmarks = await usersService.updateBookmark(userId, payload);
      res.success(bookmarks, 'Bookmarks updated successfully');
    } catch (error) {
      console.log('updateBookmark error:', error);
      next(error);
    }
  }

  async resetPassword(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { password } = req.body;
      const organization_id = req.user.organization.id;
      const result = await usersService.resetUserPassword(Number(id), password, organization_id);
      res.success(result, result.message);
    } catch (error) {
      console.log('resetPassword error:', error);
      next(error);
    }
  }
}
