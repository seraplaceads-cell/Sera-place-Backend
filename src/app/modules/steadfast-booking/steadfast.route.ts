import { Router } from 'express';
import { SteadfastController } from './steadfast.controller';

const router = Router();

// Public webhook - Bearer token দিয়ে protected
router.post('/webhook', SteadfastController.webhook);

// Admin protected routes
router.post(
  '/create/:orderId',
  // এখানে তোমার existing auth এবং admin middleware বসাবে
  SteadfastController.createParcel,
);

router.post(
  '/sync',
  // এখানে তোমার existing auth এবং admin middleware বসাবে
  SteadfastController.syncOrders,
);

router.get(
  '/balance',
  // এখানে তোমার existing auth এবং admin middleware বসাবে
  SteadfastController.getBalance,
);

router.post(
  '/reset/:orderId',
  // এখানে তোমার existing auth এবং admin middleware বসাবে
  SteadfastController.resetSteadfastBooking,
);

export const SteadfastRoutes = router;
