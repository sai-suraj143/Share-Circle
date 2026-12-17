import {
  BLOCKING_PERIOD_STATUSES,
  BorrowRequest,
} from '../models/BorrowRequest.js';
import { Resource } from '../models/Resource.js';
import { ApiError } from '../middleware/errorHandler.js';
import { isValidObjectId } from '../utils/validators.js';
import {
  createNotificationSafe,
  startOfUtcDay,
} from '../services/reminderService.js';

function startOfTodayUtc() {
  return startOfUtcDay(new Date());
}

function parseUtcDateOnly(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const trimmed = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    const date = new Date(Date.UTC(year, month, day));
    if (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month &&
      date.getUTCDate() === day
    ) {
      return date;
    }
    return null;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(
    Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()),
  );
}

export async function syncOverdueRequests() {
  const today = startOfTodayUtc();
  await BorrowRequest.updateMany(
    { status: 'ACTIVE', endDate: { $lt: today } },
    { $set: { status: 'OVERDUE' } },
  );
}

export async function recalculateResourceAvailability(resourceId) {
  const resource = await Resource.findById(resourceId);
  if (!resource) return null;

  // Respect owner manual pause
  if (resource.status === 'unavailable') {
    return resource;
  }

  const today = startOfTodayUtc();

  const hasActiveLoan = await BorrowRequest.exists({
    resource: resource._id,
    status: { $in: ['ACTIVE', 'RETURN_REQUESTED', 'OVERDUE'] },
  });

  if (hasActiveLoan) {
    resource.status = 'borrowed';
    await resource.save();
    return resource;
  }

  const hasCurrentApprovedReservation = await BorrowRequest.exists({
    resource: resource._id,
    status: 'APPROVED',
    startDate: { $lte: today },
    endDate: { $gte: today },
  });

  resource.status = hasCurrentApprovedReservation ? 'borrowed' : 'available';
  await resource.save();
  return resource;
}

function serializeRequest(doc) {
  const obj = doc.toObject ? doc.toObject() : doc;
  const resource = obj.resource && typeof obj.resource === 'object' ? obj.resource : null;
  const borrower = obj.borrower && typeof obj.borrower === 'object' ? obj.borrower : null;
  const owner = obj.owner && typeof obj.owner === 'object' ? obj.owner : null;

  return {
    id: obj._id.toString(),
    status: obj.status,
    startDate: obj.startDate,
    endDate: obj.endDate,
    note: obj.note,
    handoverAt: obj.handoverAt,
    returnInitiatedAt: obj.returnInitiatedAt || obj.returnRequestedAt || null,
    returnRequestedAt: obj.returnRequestedAt || obj.returnInitiatedAt || null,
    returnConfirmedAt: obj.returnConfirmedAt || obj.completedAt || null,
    completedAt: obj.completedAt || obj.returnConfirmedAt || null,
    remindersSent: Array.isArray(obj.remindersSent) ? obj.remindersSent : [],
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt,
    resource: resource
      ? {
          id: resource._id.toString(),
          title: resource.title,
          category: resource.category,
          pickupLocation: resource.pickupLocation,
          imageUrl: resource.imageUrl,
          status: resource.status,
        }
      : null,
    borrower: borrower
      ? {
          id: borrower._id.toString(),
          name: borrower.name,
          email: borrower.email,
          department: borrower.department,
          verifiedCampusMember: Boolean(borrower.verifiedCampusMember),
        }
      : null,
    owner: owner
      ? {
          id: owner._id.toString(),
          name: owner.name,
          email: owner.email,
          department: owner.department,
          verifiedCampusMember: Boolean(owner.verifiedCampusMember),
        }
      : null,
  };
}

async function populateRequest(id) {
  return BorrowRequest.findById(id)
    .populate('resource', 'title category pickupLocation imageUrl status')
    .populate('borrower', 'name email department verifiedCampusMember')
    .populate('owner', 'name email department verifiedCampusMember');
}

async function findOverlappingBooking(resourceId, startDate, endDate, excludeRequestId = null) {
  const query = {
    resource: resourceId,
    status: { $in: BLOCKING_PERIOD_STATUSES },
    startDate: { $lte: endDate },
    endDate: { $gte: startDate },
  };
  if (excludeRequestId) {
    query._id = { $ne: excludeRequestId };
  }
  return BorrowRequest.findOne(query);
}

const TRANSITION_RULES = {
  approve: {
    actor: 'owner',
    allowedFrom: ['PENDING'],
    nextStatus: 'APPROVED',
  },
  reject: {
    actor: 'owner',
    allowedFrom: ['PENDING'],
    nextStatus: 'REJECTED',
  },
  handover: {
    actor: 'owner',
    allowedFrom: ['APPROVED'],
    nextStatus: 'ACTIVE',
  },
  request_return: {
    actor: 'borrower',
    allowedFrom: ['ACTIVE', 'OVERDUE'],
    nextStatus: 'RETURN_REQUESTED',
  },
  confirm_return: {
    actor: 'owner',
    allowedFrom: ['RETURN_REQUESTED'],
    nextStatus: 'COMPLETED',
  },
  cancel: {
    actor: 'borrower',
    allowedFrom: ['PENDING'],
    nextStatus: 'CANCELLED',
  },
};

export async function createBorrowRequest(req, res, next) {
  try {
    await syncOverdueRequests();
    const { resourceId, startDate, endDate, note } = req.body || {};

    if (!isValidObjectId(resourceId)) {
      throw new ApiError(400, 'Valid resourceId is required.');
    }

    const resource = await Resource.findById(resourceId);
    if (!resource) {
      throw new ApiError(404, 'Resource listing not found.');
    }

    if (resource.owner.toString() === req.user._id.toString()) {
      throw new ApiError(403, 'You cannot request to borrow your own resource.');
    }

    if (resource.status === 'unavailable') {
      throw new ApiError(
        409,
        'This resource is marked unavailable by its owner and cannot accept requests.',
      );
    }

    const start = parseUtcDateOnly(startDate);
    const end = parseUtcDateOnly(endDate);
    if (!start || !end) {
      throw new ApiError(400, 'Valid startDate and endDate (YYYY-MM-DD) are required.');
    }

    const today = startOfTodayUtc();
    if (start < today || end < today) {
      throw new ApiError(400, 'Borrowing dates cannot be in the past.');
    }

    if (start >= end) {
      throw new ApiError(400, 'Start date must be before end date.');
    }

    const requestedDays = Math.round((end - start) / 86400000);
    if (requestedDays > resource.maxLoanDays) {
      throw new ApiError(
        400,
        `Requested duration (${requestedDays} days) exceeds the owner limit of ${resource.maxLoanDays} days.`,
      );
    }

    const overlap = await findOverlappingBooking(resource._id, start, end);
    if (overlap) {
      throw new ApiError(
        409,
        'Selected dates overlap with an existing approved or active borrowing period.',
      );
    }

    const duplicatePending = await BorrowRequest.findOne({
      resource: resource._id,
      borrower: req.user._id,
      status: 'PENDING',
      startDate: { $lte: end },
      endDate: { $gte: start },
    });
    if (duplicatePending) {
      throw new ApiError(
        409,
        'You already have an overlapping pending request for this resource.',
      );
    }

    const created = await BorrowRequest.create({
      resource: resource._id,
      borrower: req.user._id,
      owner: resource.owner,
      startDate: start,
      endDate: end,
      note: typeof note === 'string' ? note.trim().slice(0, 500) : '',
      status: 'PENDING',
    });

    const populated = await populateRequest(created._id);
    res.status(201).json({
      request: serializeRequest(populated),
    });
  } catch (err) {
    next(err);
  }
}

export async function getMyActivity(req, res, next) {
  try {
    await syncOverdueRequests();
    const userId = req.user._id;

    const [myBorrowingsDocs, incomingDocs] = await Promise.all([
      BorrowRequest.find({ borrower: userId })
        .populate('resource', 'title category pickupLocation imageUrl status')
        .populate('borrower', 'name email department verifiedCampusMember')
        .populate('owner', 'name email department verifiedCampusMember')
        .sort({ createdAt: -1 }),
      BorrowRequest.find({ owner: userId })
        .populate('resource', 'title category pickupLocation imageUrl status')
        .populate('borrower', 'name email department verifiedCampusMember')
        .populate('owner', 'name email department verifiedCampusMember')
        .sort({ createdAt: -1 }),
    ]);

    res.json({
      myBorrowings: myBorrowingsDocs.map(serializeRequest),
      incomingRequests: incomingDocs.map(serializeRequest),
    });
  } catch (err) {
    next(err);
  }
}

export async function updateBorrowRequestStatus(req, res, next) {
  try {
    await syncOverdueRequests();
    const { id } = req.params;
    const { action } = req.body || {};

    if (!isValidObjectId(id)) {
      throw new ApiError(400, 'Invalid borrow request ID.');
    }

    const rule = TRANSITION_RULES[action];
    if (!rule) {
      throw new ApiError(
        400,
        'Invalid action. Allowed actions: approve, reject, handover, request_return, confirm_return, cancel.',
      );
    }

    const request = await BorrowRequest.findById(id);
    if (!request) {
      throw new ApiError(404, 'Borrow request not found.');
    }

    const userId = req.user._id.toString();
    const isOwner = request.owner.toString() === userId;
    const isBorrower = request.borrower.toString() === userId;

    if (rule.actor === 'owner' && !isOwner) {
      throw new ApiError(403, 'Only the resource owner can perform this action.');
    }
    if (rule.actor === 'borrower' && !isBorrower) {
      throw new ApiError(403, 'Only the borrower can perform this action.');
    }

    if (!rule.allowedFrom.includes(request.status)) {
      throw new ApiError(
        409,
        `Cannot ${action.replace('_', ' ')} a request in ${request.status} state.`,
      );
    }

    if (action === 'approve') {
      const resource = await Resource.findById(request.resource);
      if (!resource || resource.status === 'unavailable') {
        throw new ApiError(409, 'This resource is unavailable and cannot be approved.');
      }

      const overlap = await findOverlappingBooking(
        request.resource,
        request.startDate,
        request.endDate,
        request._id,
      );
      if (overlap) {
        throw new ApiError(
          409,
          'Cannot approve: dates overlap with an existing approved or active borrowing period.',
        );
      }

      request.status = 'APPROVED';
      await request.save();

      await BorrowRequest.updateMany(
        {
          resource: request.resource,
          _id: { $ne: request._id },
          status: 'PENDING',
          startDate: { $lte: request.endDate },
          endDate: { $gte: request.startDate },
        },
        { $set: { status: 'REJECTED' } },
      );

      await recalculateResourceAvailability(request.resource);
    } else if (action === 'handover') {
      const resource = await Resource.findById(request.resource);
      if (!resource || resource.status === 'unavailable') {
        throw new ApiError(409, 'Cannot confirm handover while the resource is unavailable.');
      }

      const otherActive = await BorrowRequest.exists({
        resource: request.resource,
        _id: { $ne: request._id },
        status: { $in: ['ACTIVE', 'RETURN_REQUESTED', 'OVERDUE'] },
      });
      if (otherActive) {
        throw new ApiError(
          409,
          'Cannot confirm handover while another borrowing is still active.',
        );
      }

      resource.status = 'borrowed';
      await resource.save();

      request.status = 'ACTIVE';
      request.handoverAt = new Date();
      await request.save();
    } else if (action === 'request_return') {
      const now = new Date();
      request.status = 'RETURN_REQUESTED';
      request.returnInitiatedAt = now;
      request.returnRequestedAt = now;
      await request.save();

      const populatedForNotify = await populateRequest(request._id);
      const itemTitle = populatedForNotify.resource?.title || 'your resource';
      const borrowerName = populatedForNotify.borrower?.name || 'The borrower';

      await createNotificationSafe({
        recipient: request.owner,
        relatedRequest: request._id,
        relatedResource: request.resource,
        type: 'RETURN_INITIATED',
        title: `Return initiated: ${itemTitle}`,
        message: `${borrowerName} marked "${itemTitle}" as ready for return. Please confirm once you receive it.`,
        dedupeKey: `${request._id.toString()}:RETURN_INITIATED:${request.owner.toString()}`,
      });
    } else if (action === 'confirm_return') {
      const now = new Date();
      request.status = 'COMPLETED';
      request.returnConfirmedAt = now;
      request.completedAt = now;
      await request.save();

      await recalculateResourceAvailability(request.resource);

      const populatedForNotify = await populateRequest(request._id);
      const itemTitle = populatedForNotify.resource?.title || 'the borrowed resource';
      const ownerName = populatedForNotify.owner?.name || 'The owner';

      await createNotificationSafe({
        recipient: request.borrower,
        relatedRequest: request._id,
        relatedResource: request.resource,
        type: 'RETURN_CONFIRMED',
        title: `Return confirmed: ${itemTitle}`,
        message: `${ownerName} confirmed the return of "${itemTitle}". This borrowing transaction is now completed.`,
        dedupeKey: `${request._id.toString()}:RETURN_CONFIRMED:${request.borrower.toString()}`,
      });
    } else {
      request.status = rule.nextStatus;
      await request.save();
    }

    const populated = await populateRequest(request._id);
    res.json({
      request: serializeRequest(populated),
    });
  } catch (err) {
    next(err);
  }
}
