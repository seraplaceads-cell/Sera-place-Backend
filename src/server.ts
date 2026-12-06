import app from './app.js';
import { envVars } from './app/config/env.js';
import 'dotenv/config';
import { startSteadfastCron } from './app/modules/steadfast-booking/steadfast.cron.js';

const bootstrap = () => {
  try {
    app.listen(envVars.PORT, () => {
      console.log(`🚀 Server is running on http://localhost:${envVars.PORT}`);
    });
    // Server successfully started হওয়ার পর
    // startSteadfastCron();
  } catch (error) {
    console.log(error);
  }
};

bootstrap();
