import { Router } from 'express';
import { CashCardController } from './cashcard.controller';
import {
  getAllCashCardsQuerySchema,
  getCashCardsByUserQuerySchema,
  // cashCardIdParamsSchema,
  createCashCardBodySchema,
  // updateCashCardBodySchema,
  rechargeCardBodySchema,
  removeGiftCardBodySchema,
  // swipeCardBodySchema,
  getCashCardProductsQuerySchema,
  // getCashCardTransactionsQuerySchema,
  verifyCardPinBodySchema,
} from './cashcard.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const cashCardController = new CashCardController();

const router = Router();

// =======================================================
// CASH CARD ROUTES
// =======================================================

router.get(
  '/products',
  verifyUserToken,
  validateRequest({
    query: getCashCardProductsQuerySchema,
  }),
  cashCardController.getCashCardProducts,
);

router.post(
  '/cards',
  verifyUserToken,
  validateRequest({
    body: createCashCardBodySchema,
  }),
  cashCardController.createCashCard,
);

router.get('/cards/by-number/:cardNumber', verifyUserToken, cashCardController.getCashCardByNumber);

router.get(
  '/cards/by-user',
  verifyUserToken,
  validateRequest({
    query: getCashCardsByUserQuerySchema,
  }),
  cashCardController.getCashCardsByUser,
);

router.post(
  '/cards/recharge',
  verifyUserToken,
  validateRequest({
    body: rechargeCardBodySchema,
  }),
  cashCardController.rechargeCard,
);

router.post(
  '/cards/verify-pin',
  verifyUserToken,
  validateRequest({
    body: verifyCardPinBodySchema,
  }),
  cashCardController.verifyCardPin,
);

router.post(
  '/cards/remove-gift-card',
  verifyUserToken,
  validateRequest({
    body: removeGiftCardBodySchema,
  }),
  cashCardController.removeGiftCard,
);

router.get(
  '/cards',
  verifyUserToken,
  validateRequest({
    query: getAllCashCardsQuerySchema,
  }),
  cashCardController.getAllCashCards,
);

// router.get(
//   '/cards/:id',
//   verifyUserToken,
//   validateRequest({
//     params: cashCardIdParamsSchema,
//   }),
//   cashCardController.getCashCardById,
// );

// router.put(
//   '/cards/:id',
//   verifyUserToken,
//   validateRequest({
//     params: cashCardIdParamsSchema,
//     body: updateCashCardBodySchema,
//   }),
//   cashCardController.updateCashCard,
// );

// router.delete(
//   '/cards/:id',
//   verifyUserToken,
//   validateRequest({
//     params: cashCardIdParamsSchema,
//   }),
//   cashCardController.deleteCashCard,
// );

// router.post(
//   '/cards/swipe',
//   verifyUserToken,
//   validateRequest({
//     body: swipeCardBodySchema,
//   }),
//   cashCardController.swipeCard,
// );

// router.get(
//   '/transactions',
//   verifyUserToken,
//   validateRequest({
//     query: getCashCardTransactionsQuerySchema,
//   }),
//   cashCardController.getCashCardTransactions,
// );

export default router;
