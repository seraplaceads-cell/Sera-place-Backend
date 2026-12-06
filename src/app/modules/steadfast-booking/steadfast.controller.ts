import { Request, Response } from 'express';
import { SteadfastService } from './steadfast.service';

const createParcel = async (req: Request, res: Response) => {
  const result = await SteadfastService.createSteadfastParcel(
    req.params.orderId as string,
  );

  res.status(200).json({
    success: true,
    message: 'Steadfast parcel created successfully',
    data: result,
  });
};

const webhook = async (req: Request, res: Response) => {
  const expectedToken = process.env.STEADFAST_BEARER_TOKEN;

  if (!expectedToken) {
    return res.status(500).json({
      success: false,
      message: 'Webhook token is not configured',
    });
  }

  const authHeader = req.headers.authorization;

  const receivedToken = authHeader?.startsWith('Bearer ')
    ? authHeader.slice(7)
    : '';

  if (
    !receivedToken ||
    receivedToken.length !== expectedToken.length ||
    !require('crypto').timingSafeEqual(
      Buffer.from(receivedToken),
      Buffer.from(expectedToken),
    )
  ) {
    return res.status(401).json({
      success: false,
      message: 'Unauthorized webhook request',
    });
  }

  const result = await SteadfastService.handleSteadfastWebhook(req.body);

  return res.status(200).json({
    success: true,
    message: 'Webhook processed successfully',
    data: result,
  });
};

const syncOrders = async (_req: Request, res: Response) => {
  const result = await SteadfastService.syncSteadfastOrders();

  res.status(200).json({
    success: true,
    message: 'Steadfast orders synced',
    data: result,
  });
};

const getBalance = async (_req: Request, res: Response) => {
  const result = await SteadfastService.getSteadfastBalance();

  res.status(200).json({
    success: true,
    message: 'Steadfast balance fetched',
    data: result,
  });
};

const resetSteadfastBooking = async (_req: Request, res: Response) => {
  const result = await SteadfastService.resetSteadfastBooking(
    _req.params.orderId as string,
  );
  res.status(200).json({
    success: true,
    message: 'Steadfast booking reset successfully',
    data: result,
  });
};

export const SteadfastController = {
  createParcel,
  webhook,
  syncOrders,
  getBalance,
  resetSteadfastBooking,
};
