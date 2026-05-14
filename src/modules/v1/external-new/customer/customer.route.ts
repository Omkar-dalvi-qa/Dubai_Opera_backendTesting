import { Router } from 'express';
import { validateRequest } from '@/middleware/validateRequest';
import { CustomerController } from './customer.controller';
import { customerUpdateBodySchema, getCartQuerySchema } from './customer.validator';

const customerController = new CustomerController();
const router = Router();



router.post(
  '/',
  validateRequest({
    body: customerUpdateBodySchema,
  }),
  customerController.upsertCustomer.bind(customerController),
);

router.get(
  '/cart',
  validateRequest({
    query: getCartQuerySchema,
  }),
  customerController.getCart.bind(customerController),
);

router.get(
  '/booking-history',
  validateRequest({
    query: getCartQuerySchema,
  }),
  customerController.getBookingHistory.bind(customerController),
)

export default router;
