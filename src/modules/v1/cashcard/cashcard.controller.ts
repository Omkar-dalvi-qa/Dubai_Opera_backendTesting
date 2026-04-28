import { Request, Response } from 'express';
import { CashCardService } from './cashcard.service';
import { BookingService } from '@/modules/v1/pos/booking/booking.service';
import {
  CreateCashCardPayload,
  UpdateCashCardPayload,
  RechargeCardPayload,
  VerifyCardPinPayload,
  RemoveGiftCardPayload,
  // SwipeCardPayload,
  // CreateVendingMachinePayload,
  // UpdateVendingMachinePayload,
  // CreateVendingMachineConfigPayload,
  // UpdateVendingMachineConfigPayload,
  // EndPlaySessionPayload,
} from './cashcard.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const cashCardService = new CashCardService();
const bookingService = new BookingService();

export class CashCardController {
  // =======================================================
  // CASH CARD ENDPOINTS
  // =======================================================

  async getAllCashCards(req: Request, res: Response): Promise<void> {
    try {
      const { cards, total } = await cashCardService.getAllCashCards(req.query);
      const { page, limit, is_all } = req.query;

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(cards, 'Gift cards fetched successfully');
      } else {
        res.paginated(
          cards,
          Number(page),
          Number(limit),
          Number(total),
          'Gift cards fetched successfully',
        );
      }
    } catch (error) {
      console.log('getAllCashCards error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getCashCardById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const card = await cashCardService.getCashCardById(Number(id));
      res.success(card, 'Cash card found successfully');
    } catch (error) {
      console.log('getCashCardById error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getCashCardByNumber(req: Request, res: Response): Promise<void> {
    try {
      const { cardNumber } = req.params;
      if (!cardNumber) {
        throw new Error('Card number is required');
      }
      const card = await cashCardService.getCashCardByNumber(cardNumber);
      res.success(card, 'Cash card found successfully');
    } catch (error) {
      console.log('getCashCardByNumber error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getCashCardsByUser(req: Request, res: Response): Promise<void> {
    try {
      const cards = await cashCardService.getCashCardsByUser(req.query);
      res.success(cards, 'Cash cards fetched successfully');
    } catch (error) {
      console.log('getCashCardsByUser error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createCashCard(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const payload = req.body as CreateCashCardPayload;
      // const userId = req.user?.id;
      const card = await cashCardService.createCashCard(payload, req.user);
      res.success(card, 'Cash card created successfully');
    } catch (error) {
      console.log('createCashCard error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateCashCard(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const payload = req.body as UpdateCashCardPayload;
      const card = await cashCardService.updateCashCard(Number(id), payload);
      res.success(card, 'Cash card updated successfully');
    } catch (error) {
      console.log('updateCashCard error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteCashCard(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const card = await cashCardService.deleteCashCard(Number(id));
      res.success(card, 'Cash card deleted successfully');
    } catch (error) {
      console.log('deleteCashCard error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async rechargeCard(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const payload = req.body as RechargeCardPayload;
      // const userId = req.user?.id;
      const card = await cashCardService.rechargeCard(payload, req.user);
      res.success(card, 'Card recharged successfully');
    } catch (error) {
      console.log('rechargeCard error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async verifyCardPin(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const payload = req.body as VerifyCardPinPayload;
      const card = await cashCardService.verifyCardPin({
        card_id: payload.card_id,
        pin_code: String(payload.pin_code ?? ''),
      });
      const reservation_adjustment = await bookingService.addGiftCardToReservation(
        Number(payload.reservation_id),
        Number(payload.card_id),
      );
      res.success(
        {
          card,
          reservation_adjustment,
        },
        'Gift card PIN verified successfully',
      );
    } catch (error) {
      console.log('verifyCardPin error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async removeGiftCard(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const payload = req.body as RemoveGiftCardPayload;
      const reservation_adjustment = await bookingService.removeGiftCardFromReservation(
        Number(payload.reservation_id),
        Number(payload.card_id),
      );
      res.success(
        {
          reservation_adjustment,
        },
        'Gift card removed successfully',
      );
    } catch (error) {
      console.log('removeGiftCard error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  // async swipeCard(req: AuthenticatedRequest, res: Response): Promise<void> {
  //   try {
  //     const payload = req.body as SwipeCardPayload;
  //     const userId = req.user?.id;
  //     const result = await cashCardService.swipeCard(payload, userId);
  //     res.success(result, 'Card swiped successfully');
  //   } catch (error) {
  //     console.log('swipeCard error:', error);
  //     res.fail((error as Error).message || 'Internal server error');
  //   }
  // }

  // =======================================================
  // VENDING MACHINE ENDPOINTS
  // =======================================================

  // async getAllVendingMachines(req: Request, res: Response): Promise<void> {
  //   try {
  //     const { machines, total } = await cashCardService.getAllVendingMachines(req.query);
  //     const { page, limit, is_all } = req.query;

  //     const isAll = String(is_all) === 'true';
  //     if (isAll) {
  //       res.success(machines, 'Vending machines fetched successfully');
  //     } else {
  //       res.paginated(
  //         machines,
  //         Number(page),
  //         Number(limit),
  //         Number(total),
  //         'Vending machines fetched successfully',
  //       );
  //     }
  //   } catch (error) {
  //     console.log('getAllVendingMachines error:', error);
  //     res.fail((error as Error).message || 'Internal server error');
  //   }
  // }

  // async getVendingMachineById(req: Request, res: Response): Promise<void> {
  //   try {
  //     const { id } = req.params;
  //     const machine = await cashCardService.getVendingMachineById(Number(id));
  //     res.success(machine, 'Vending machine found successfully');
  //   } catch (error) {
  //     console.log('getVendingMachineById error:', error);
  //     res.fail((error as Error).message || 'Internal server error');
  //   }
  // }

  // async createVendingMachine(req: Request, res: Response): Promise<void> {
  //   try {
  //     const payload = req.body as CreateVendingMachinePayload;
  //     const machine = await cashCardService.createVendingMachine(payload);
  //     res.success(machine, 'Vending machine created successfully');
  //   } catch (error) {
  //     console.log('createVendingMachine error:', error);
  //     res.fail((error as Error).message || 'Internal server error');
  //   }
  // }

  // async updateVendingMachine(req: Request, res: Response): Promise<void> {
  //   try {
  //     const { id } = req.params;
  //     const payload = req.body as UpdateVendingMachinePayload;
  //     const machine = await cashCardService.updateVendingMachine(Number(id), payload);
  //     res.success(machine, 'Vending machine updated successfully');
  //   } catch (error) {
  //     console.log('updateVendingMachine error:', error);
  //     res.fail((error as Error).message || 'Internal server error');
  //   }
  // }

  // async deleteVendingMachine(req: Request, res: Response): Promise<void> {
  //   try {
  //     const { id } = req.params;
  //     const machine = await cashCardService.deleteVendingMachine(Number(id));
  //     res.success(machine, 'Vending machine deleted successfully');
  //   } catch (error) {
  //     console.log('deleteVendingMachine error:', error);
  //     res.fail((error as Error).message || 'Internal server error');
  //   }
  // }

  // =======================================================
  // VENDING MACHINE CONFIG ENDPOINTS
  // =======================================================

  // async createVendingMachineConfig(req: Request, res: Response): Promise<void> {
  //   try {
  //     const payload = req.body as CreateVendingMachineConfigPayload;
  //     const config = await cashCardService.createVendingMachineConfig(payload);
  //     res.success(config, 'Vending machine configuration created successfully');
  //   } catch (error) {
  //     console.log('createVendingMachineConfig error:', error);
  //     res.fail((error as Error).message || 'Internal server error');
  //   }
  // }

  // async updateVendingMachineConfig(req: Request, res: Response): Promise<void> {
  //   try {
  //     const { id } = req.params;
  //     const payload = req.body as UpdateVendingMachineConfigPayload;
  //     const config = await cashCardService.updateVendingMachineConfig(Number(id), payload);
  //     res.success(config, 'Vending machine configuration updated successfully');
  //   } catch (error) {
  //     console.log('updateVendingMachineConfig error:', error);
  //     res.fail((error as Error).message || 'Internal server error');
  //   }
  // }

  // async deleteVendingMachineConfig(req: Request, res: Response): Promise<void> {
  //   try {
  //     const { id } = req.params;
  //     await cashCardService.deleteVendingMachineConfig(Number(id));
  //     res.success(null, 'Vending machine configuration deleted successfully');
  //   } catch (error) {
  //     console.log('deleteVendingMachineConfig error:', error);
  //     res.fail((error as Error).message || 'Internal server error');
  //   }
  // }

  // =======================================================
  // PLAY SESSION ENDPOINTS
  // =======================================================

  // async getAllPlaySessions(req: Request, res: Response): Promise<void> {
  //   try {
  //     const { sessions, total } = await cashCardService.getAllPlaySessions(req.query);
  //     const { page, limit } = req.query;

  //     res.paginated(
  //       sessions,
  //       Number(page),
  //       Number(limit),
  //       Number(total),
  //       'Play sessions fetched successfully',
  //     );
  //   } catch (error) {
  //     console.log('getAllPlaySessions error:', error);
  //     res.fail((error as Error).message || 'Internal server error');
  //   }
  // }

  // async endPlaySession(req: AuthenticatedRequest, res: Response): Promise<void> {
  //   try {
  //     const payload = req.body as EndPlaySessionPayload;
  //     const userId = req.user?.id;
  //     const result = await cashCardService.endPlaySession(payload, userId);
  //     res.success(result, 'Play session ended successfully');
  //   } catch (error) {
  //     console.log('endPlaySession error:', error);
  //     res.fail((error as Error).message || 'Internal server error');
  //   }
  // }

  // async getPlaySessionRemainingTime(req: Request, res: Response): Promise<void> {
  //   try {
  //     const { id } = req.params;
  //     const result = await cashCardService.getPlaySessionRemainingTime(Number(id));
  //     res.success(result, 'Remaining time fetched successfully');
  //   } catch (error) {
  //     console.log('getPlaySessionRemainingTime error:', error);
  //     res.fail((error as Error).message || 'Internal server error');
  //   }
  // }

  // async markPlaySessionCompleted(req: AuthenticatedRequest, res: Response): Promise<void> {
  //   try {
  //     const { id } = req.params;
  //     const { notes } = req.body;
  //     const result = await cashCardService.markPlaySessionCompleted(Number(id), notes);
  //     res.success(result, 'Play session marked as completed successfully');
  //   } catch (error) {
  //     console.log('markPlaySessionCompleted error:', error);
  //     res.fail((error as Error).message || 'Internal server error');
  //   }
  // }

  // =======================================================
  // CASH CARD PRODUCTS ENDPOINTS
  // =======================================================

  async getCashCardProducts(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { card_mode, status } = req.query;
      const products = await cashCardService.getCashCardProducts(
        {
          card_mode: card_mode as string,
          status: status as string,
        },
        req.user,
      );
      res.success(products, 'Cash card products fetched successfully');
    } catch (error) {
      console.log('getCashCardProducts error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getCashCardTransactions(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { transactions, total } = await cashCardService.getCashCardTransactions(
        req.query,
        req.user,
      );
      const { page, limit, is_all } = req.query;

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(transactions, 'Cash card transactions fetched successfully');
      } else {
        res.paginated(
          transactions,
          Number(page),
          Number(limit),
          Number(total),
          'Cash card transactions fetched successfully',
        );
      }
    } catch (error) {
      console.log('getCashCardTransactions error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}
