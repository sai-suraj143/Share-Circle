import { Notification } from '../models/Notification.js';
import { ApiError } from '../middleware/errorHandler.js';
import { isValidObjectId } from '../utils/validators.js';

function serializeNotification(doc) {
  const obj = doc.toObject ? doc.toObject() : doc;
  return {
    id: obj._id.toString(),
    type: obj.type,
    title: obj.title,
    message: obj.message,
    isRead: Boolean(obj.isRead),
    readAt: obj.readAt,
    relatedRequestId: obj.relatedRequest ? obj.relatedRequest.toString() : null,
    relatedResourceId: obj.relatedResource ? obj.relatedResource.toString() : null,
    createdAt: obj.createdAt,
  };
}

export async function listNotifications(req, res, next) {
  try {
    const userId = req.user._id;
    const [docs, unreadCount] = await Promise.all([
      Notification.find({ recipient: userId })
        .sort({ createdAt: -1 })
        .limit(50),
      Notification.countDocuments({ recipient: userId, isRead: false }),
    ]);

    res.json({
      notifications: docs.map(serializeNotification),
      unreadCount,
    });
  } catch (err) {
    next(err);
  }
}

export async function markNotificationRead(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      throw new ApiError(400, 'Invalid notification ID.');
    }

    const existing = await Notification.findById(id);
    if (!existing) {
      throw new ApiError(404, 'Notification not found.');
    }

    if (existing.recipient.toString() !== req.user._id.toString()) {
      throw new ApiError(403, 'You can only update your own notifications.');
    }

    if (!existing.isRead) {
      existing.isRead = true;
      existing.readAt = new Date();
      await existing.save();
    }

    const unreadCount = await Notification.countDocuments({
      recipient: req.user._id,
      isRead: false,
    });

    res.json({
      notification: serializeNotification(existing),
      unreadCount,
    });
  } catch (err) {
    next(err);
  }
}

export async function markAllNotificationsRead(req, res, next) {
  try {
    const now = new Date();
    const result = await Notification.updateMany(
      { recipient: req.user._id, isRead: false },
      { $set: { isRead: true, readAt: now } },
    );

    res.json({
      updatedCount: result.modifiedCount || 0,
      unreadCount: 0,
    });
  } catch (err) {
    next(err);
  }
}
