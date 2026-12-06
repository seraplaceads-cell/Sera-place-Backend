import cron from 'node-cron';
import { SteadfastService } from './steadfast.service';

export const startSteadfastCron = () => {
  cron.schedule('*/10 * * * *', async () => {
    console.log('[Steadfast Cron] Sync started');

    try {
      const result = await SteadfastService.syncSteadfastOrders();

      console.log('[Steadfast Cron] Sync completed', result);
    } catch (error) {
      console.error('[Steadfast Cron] Sync failed:', error);
    }
  });

  console.log('[Steadfast Cron] Scheduled every 10 minutes');
};
