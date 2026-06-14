import { Router } from 'express';
import { CashCardController } from './cash-card.controller';
import { validateRequest } from '@/middleware/validateRequest';
import {
  cashCardReserveBodySchema,
  getAllCashCardsQuerySchema,
  getUserCashCardsQuerySchema,
  removeGiftCardBodySchema,
  verifyCashCardPinExternalBodySchema,
} from './cash-card.validator';

const cashCardController = new CashCardController();
const router = Router();

router.get(
  '/',
  validateRequest({ query: getAllCashCardsQuerySchema }),
  cashCardController.getAllCashCards.bind(cashCardController),
);

router.get(
  '/user-cards',
  validateRequest({ query: getUserCashCardsQuerySchema }),
  cashCardController.getUserCashCards.bind(cashCardController),
);

router.post(
  '/verify-pin',
  validateRequest({ body: verifyCashCardPinExternalBodySchema }),
  cashCardController.verifyCashCardPin.bind(cashCardController),
);

router.post(
  '/remove',
  validateRequest({ body: removeGiftCardBodySchema }),
  cashCardController.removeGiftCard.bind(cashCardController),
);

router.post(
  '/reserve',
  validateRequest({ body: cashCardReserveBodySchema }),
  cashCardController.reserveCashCard.bind(cashCardController),
);

export default router;
