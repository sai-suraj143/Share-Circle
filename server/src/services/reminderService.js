import cron from 'node-cron';
import { BorrowRequest } from '../models/BorrowRequest.js';
import { Notification } from '../models/Notification.js';

export function startOfUtcDay(date = new Date()) {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}

export function addUtcDays(utcDate, days) {
  return new Date(utcDate.getTime() + days * 86400000);
}

function formatUtcDateLabel(date) {
  return new Date(date).toLocaleDateString('en-IN', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export async function createNotificationSafe({
  recipient,
  relatedRequest,
  relatedResource,
  type,
  title,
  message,
  dedupeKey,
}) {
  try {
    const doc = await Notification.create({
      recipient,
      relatedRequest,
      relatedResource,
      type,
      title,
      message,
      dedupeKey,
    });
    return { created: true, notification: doc };
  } catch (err) {
    // Unique dedupeKey guarantees idempotency across concurrent or repeated runs
    if (err?.code === 11000) {
      return { created: false, notification: null };
    }
    throw err;
  }
}

async function emitReminder({ reqDoc, recipientId, type, title, message }) {
  const requestId = reqDoc._id.toString();
  const recipientKey = `${type}:${recipientId.toString()}`;
  const dedupeKey = `${requestId}:${recipientKey}`;

  if (Array.isArray(reqDoc.remindersSent) && reqDoc.remindersSent.includes(recipientKey)) {
    return false;
  }

  const { created } = await createNotificationSafe({
    recipient: recipientId,
    relatedRequest: reqDoc._id,
    relatedResource: reqDoc.resource?._id || reqDoc.resource,
    type,
    title,
    message,
    dedupeKey,
  });

  await BorrowRequest.updateOne(
    { _id: reqDoc._id },
    { $addToSet: { remindersSent: recipientKey } },
  );

  return created;
}

let reminderRunInProgress = false;

export async function runReminderCheck(referenceDate = new Date()) {
  if (reminderRunInProgress) {
    return { skipped: true, generatedCount: 0, overduePromotedCount: 0 };
  }

  reminderRunInProgress = true;
  try {
    const todayUtc = startOfUtcDay(referenceDate);
    const tomorrowUtc = addUtcDays(todayUtc, 1);

    // Promote ACTIVE borrowings whose due date is strictly before today UTC
    const overdueResult = await BorrowRequest.updateMany(
      { status: 'ACTIVE', endDate: { $lt: todayUtc } },
      { $set: { status: 'OVERDUE' } },
    );

    // Only ACTIVE and OVERDUE borrowings are eligible; COMPLETED, CANCELLED, REJECTED,
    // PENDING, APPROVED, and RETURN_REQUESTED never generate due/overdue reminders.
    const candidates = await BorrowRequest.find({
      status: { $in: ['ACTIVE', 'OVERDUE'] },
    })
      .populate('resource', 'title pickupLocation')
      .populate('borrower', 'name')
      .populate('owner', 'name');

    let generatedCount = 0;

    for (const reqDoc of candidates) {
      const dueUtc = startOfUtcDay(new Date(reqDoc.endDate));
      const itemTitle = reqDoc.resource?.title || 'Campus resource';
      const dueLabel = formatUtcDateLabel(dueUtc);

      if (reqDoc.status === 'OVERDUE' || dueUtc < todayUtc) {
        if (reqDoc.status !== 'OVERDUE') {
          await BorrowRequest.updateOne(
            { _id: reqDoc._id, status: 'ACTIVE' },
            { $set: { status: 'OVERDUE' } },
          );
        }

        const borrowerSent = await emitReminder({
          reqDoc,
          recipientId: reqDoc.borrower?._id || reqDoc.borrower,
          type: 'OVERDUE',
          title: `Overdue return: ${itemTitle}`,
          message: `Your borrowing for "${itemTitle}" was due on ${dueLabel}. Please initiate return immediately.`,
        });
        const ownerSent = await emitReminder({
          reqDoc,
          recipientId: reqDoc.owner?._id || reqDoc.owner,
          type: 'OVERDUE',
          title: `Overdue item: ${itemTitle}`,
          message: `"${itemTitle}" borrowed by ${reqDoc.borrower?.name || 'a student'} was due on ${dueLabel} and has not been returned.`,
        });
        generatedCount += (borrowerSent ? 1 : 0) + (ownerSent ? 1 : 0);
      } else if (dueUtc.getTime() === todayUtc.getTime()) {
        const sent = await emitReminder({
          reqDoc,
          recipientId: reqDoc.borrower?._id || reqDoc.borrower,
          type: 'DUE_TODAY',
          title: `Due today: ${itemTitle}`,
          message: `"${itemTitle}" is due back today (${dueLabel}) at ${reqDoc.resource?.pickupLocation || 'the pickup spot'}.`,
        });
        if (sent) generatedCount += 1;
      } else if (dueUtc.getTime() === tomorrowUtc.getTime()) {
        const sent = await emitReminder({
          reqDoc,
          recipientId: reqDoc.borrower?._id || reqDoc.borrower,
          type: 'UPCOMING_RETURN',
          title: `Upcoming return tomorrow: ${itemTitle}`,
          message: `Reminder: "${itemTitle}" is due back in 24 hours (${dueLabel}).`,
        });
        if (sent) generatedCount += 1;
      }
    }

    return {
      skipped: false,
      generatedCount,
      overduePromotedCount: overdueResult.modifiedCount || 0,
    };
  } finally {
    reminderRunInProgress = false;
  }
}

let scheduledTask = null;

export function startReminderScheduler() {
  if (scheduledTask) {
    return scheduledTask;
  }

  const cronExpr = process.env.REMINDER_CRON_SCHEDULE || '*/15 * * * *';

  // Run an initial check on startup (non-blocking)
  runReminderCheck().catch((err) => {
    console.error('[Reminder Scheduler] Initial check failed:', err);
  });

  scheduledTask = cron.schedule(
    cronExpr,
    () => {
      runReminderCheck().catch((err) => {
        console.error('[Reminder Scheduler] Periodic check failed:', err);
      });
    },
    { timezone: 'UTC' },
  );

  console.log(`[Reminder Scheduler] Active with UTC cron "${cronExpr}"`);
  return scheduledTask;
}

export function stopReminderScheduler() {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
  }
}
