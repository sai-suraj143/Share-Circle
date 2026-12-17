import 'dotenv/config';
import { connectDatabase } from './config/db.js';
import { createApp } from './app.js';
import {
  startReminderScheduler,
  stopReminderScheduler,
} from './services/reminderService.js';

const PORT = Number(process.env.PORT) || 5000;

async function start() {
  await connectDatabase(process.env.MONGODB_URI);
  console.log('Connected to MongoDB');

  startReminderScheduler();

  const app = createApp();
  const server = app.listen(PORT, '127.0.0.1', () => {
    console.log(`ShareCircle API listening on http://127.0.0.1:${PORT}`);
  });

  const shutdown = () => {
    stopReminderScheduler();
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('Failed to start ShareCircle server:', err);
  process.exit(1);
});
