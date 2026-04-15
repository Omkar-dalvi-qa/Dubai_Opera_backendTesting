import { Request, Response, NextFunction } from 'express';
import { BankService } from './bank.service';
import { CreateBankPayload, UpdateBankPayload } from './bank.types';
import {
  deleteDetailAndInvalidateList,
  getOrSetDetailCache,
  getOrSetListCache,
  setDetailAndInvalidateList,
} from '@/utils/controllerCache';

const bankService = new BankService();
const BANK_LIST_CACHE_PREFIX = 'banks:list:';
const BANK_DETAILS_CACHE_PREFIX = 'banks:detail:';

export class BankController {
  async getCardNetworks(req: Request, res: Response, next: NextFunction): Promise<void> {
    const { is_all, page, limit } = req.query as any;
    try {
      const { data, total } = await bankService.getCardNetworks(req.query);
      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(data, 'Card networks fetched successfully');
      } else {
        res.paginated(
          { data },
          Number(page),
          Number(limit),
          Number(total),
          'Card networks fetched successfully',
        );
      }
    } catch (error) {
      console.log('getCardNetworks error:', error);
      next(error);
    }
  }

  async getAllBanks(req: Request, res: Response, next: NextFunction): Promise<void> {
    const { is_all, page, limit } = req.query as any;
    try {
      const { data: result } = await getOrSetListCache<{ banks: any; total: number }>(
        BANK_LIST_CACHE_PREFIX,
        req.query as Record<string, unknown>,
        () => bankService.getAllBanks(req.query),
      );
      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(result.banks.data, 'Banks fetched successfully');
      } else {
        res.paginated(
          result.banks,
          Number(page),
          Number(limit),
          Number(result.total),
          'Banks fetched successfully',
        );
      }
    } catch (error) {
      console.log('getAllBanks error:', error);
      next(error);
    }
  }

  async getBankById(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { data: bank } = await getOrSetDetailCache<Record<string, unknown>>(
        BANK_DETAILS_CACHE_PREFIX,
        { id },
        () => bankService.getBankById(Number(id)),
      );
      res.success(bank, 'Bank found successfully');
    } catch (error) {
      console.log('getBankById error:', error);
      next(error);
    }
  }

  async createBank(req: Request, res: Response, next: NextFunction) {
    try {
      const payload: CreateBankPayload = req.body;
      const bank = await bankService.createBank(payload);
      await setDetailAndInvalidateList(
        BANK_DETAILS_CACHE_PREFIX,
        BANK_LIST_CACHE_PREFIX,
        { id: bank.id },
        bank,
      );
      res.created(bank, 'Bank created successfully');
    } catch (error) {
      console.log('createBank error:', error);
      next(error);
    }
  }

  async updateBank(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const payload: UpdateBankPayload = req.body;
      const bank = await bankService.updateBank(Number(id), payload);
      await setDetailAndInvalidateList(BANK_DETAILS_CACHE_PREFIX, BANK_LIST_CACHE_PREFIX, { id }, bank);
      res.success(bank, 'Bank updated successfully');
    } catch (error) {
      console.log('updateBank error:', error);
      next(error);
    }
  }

  async deleteBank(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const result = await bankService.deleteBank(Number(id));
      await deleteDetailAndInvalidateList(BANK_DETAILS_CACHE_PREFIX, BANK_LIST_CACHE_PREFIX, { id });
      res.success(result, 'Bank deleted successfully');
    } catch (error) {
      console.log('deleteBank error:', error);
      next(error);
    }
  }
}
