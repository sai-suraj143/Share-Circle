import { Resource, RESOURCE_CATEGORIES } from '../models/Resource.js';
import {
  BLOCKING_PERIOD_STATUSES,
  BorrowRequest,
} from '../models/BorrowRequest.js';
import { Notification } from '../models/Notification.js';
import { ApiError } from '../middleware/errorHandler.js';
import {
  escapeRegex,
  isValidObjectId,
  validateResourcePayload,
} from '../utils/validators.js';

const OWNER_PUBLIC_FIELDS =
  'name email department semester campusZone verifiedCampusMember createdAt';

function serializeResource(doc) {
  const obj = doc.toObject ? doc.toObject() : doc;
  const owner = obj.owner && typeof obj.owner === 'object' ? obj.owner : null;

  return {
    id: obj._id.toString(),
    title: obj.title,
    description: obj.description,
    category: obj.category,
    condition: obj.condition,
    imageUrl: obj.imageUrl,
    pickupLocation: obj.pickupLocation,
    maxLoanDays: obj.maxLoanDays,
    status: obj.status,
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt,
    owner: owner
      ? {
          id: owner._id.toString(),
          name: owner.name,
          email: owner.email,
          department: owner.department,
          semester: owner.semester,
          campusZone: owner.campusZone,
          verifiedCampusMember: Boolean(owner.verifiedCampusMember),
        }
      : null,
  };
}

export async function listResources(req, res, next) {
  try {
    const { category, search, status, ownerId } = req.query;
    const filter = {};

    if (category && category !== 'All') {
      if (!RESOURCE_CATEGORIES.includes(category)) {
        throw new ApiError(400, 'Invalid category filter.');
      }
      filter.category = category;
    }

    if (status && status !== 'all') {
      if (!['available', 'borrowed', 'unavailable'].includes(status)) {
        throw new ApiError(400, 'Invalid status filter.');
      }
      filter.status = status;
    }

    if (ownerId) {
      if (!isValidObjectId(ownerId)) {
        throw new ApiError(400, 'Invalid owner filter ID.');
      }
      filter.owner = ownerId;
    }

    if (typeof search === 'string' && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [
        { title: regex },
        { description: regex },
        { pickupLocation: regex },
        { category: regex },
      ];
    }

    const [docs, totalCount, availableCount] = await Promise.all([
      Resource.find(filter)
        .populate('owner', OWNER_PUBLIC_FIELDS)
        .sort({ createdAt: -1 }),
      Resource.countDocuments(),
      Resource.countDocuments({ status: 'available' }),
    ]);

    res.json({
      resources: docs.map(serializeResource),
      meta: {
        filteredCount: docs.length,
        totalCount,
        availableCount,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getResourceById(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      throw new ApiError(400, 'Invalid resource ID.');
    }

    const doc = await Resource.findById(id).populate('owner', OWNER_PUBLIC_FIELDS);
    if (!doc) {
      throw new ApiError(404, 'Resource listing not found.');
    }

    const bookedDocs = await BorrowRequest.find({
      resource: doc._id,
      status: { $in: BLOCKING_PERIOD_STATUSES },
    })
      .select('startDate endDate status')
      .sort({ startDate: 1 });

    res.json({
      resource: {
        ...serializeResource(doc),
        bookedPeriods: bookedDocs.map((b) => ({
          id: b._id.toString(),
          startDate: b.startDate,
          endDate: b.endDate,
          status: b.status,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function createResource(req, res, next) {
  try {
    const { errors, data } = validateResourcePayload(req.body || {}, {
      partial: false,
    });
    if (errors.length > 0) {
      throw new ApiError(400, errors[0], errors);
    }

    // Force owner from verified JWT and status to available on creation
    const created = await Resource.create({
      ...data,
      owner: req.user._id,
      status: 'available',
    });

    const populated = await Resource.findById(created._id).populate(
      'owner',
      OWNER_PUBLIC_FIELDS,
    );

    res.status(201).json({
      resource: serializeResource(populated),
    });
  } catch (err) {
    next(err);
  }
}

export async function updateResource(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      throw new ApiError(400, 'Invalid resource ID.');
    }

    const existing = await Resource.findById(id);
    if (!existing) {
      throw new ApiError(404, 'Resource listing not found.');
    }

    if (existing.owner.toString() !== req.user._id.toString()) {
      throw new ApiError(403, 'Only the resource owner can edit this listing.');
    }

    const { errors, data } = validateResourcePayload(req.body || {}, {
      partial: true,
    });
    if (errors.length > 0) {
      throw new ApiError(400, errors[0], errors);
    }

    if (Object.keys(data).length === 0) {
      throw new ApiError(400, 'No valid fields provided for update.');
    }

    if (data.status !== undefined) {
      if (data.status === 'borrowed') {
        throw new ApiError(
          400,
          'Borrowed status is managed automatically by the borrowing workflow.',
        );
      }
      if (data.status !== existing.status) {
        const hasOngoingLoan = await BorrowRequest.exists({
          resource: existing._id,
          status: { $in: ['ACTIVE', 'RETURN_REQUESTED', 'OVERDUE'] },
        });
        if (hasOngoingLoan) {
          throw new ApiError(
            409,
            'Cannot change resource availability while a borrowing is active.',
          );
        }
      }
    }

    Object.assign(existing, data);
    await existing.save();

    const populated = await Resource.findById(existing._id).populate(
      'owner',
      OWNER_PUBLIC_FIELDS,
    );

    res.json({
      resource: serializeResource(populated),
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteResource(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      throw new ApiError(400, 'Invalid resource ID.');
    }

    const existing = await Resource.findById(id);
    if (!existing) {
      throw new ApiError(404, 'Resource listing not found.');
    }

    if (existing.owner.toString() !== req.user._id.toString()) {
      throw new ApiError(403, 'Only the resource owner can delete this listing.');
    }

    const hasProtectedBooking = await BorrowRequest.exists({
      resource: existing._id,
      status: { $in: ['APPROVED', 'ACTIVE', 'RETURN_REQUESTED', 'OVERDUE'] },
    });
    if (hasProtectedBooking) {
      throw new ApiError(
        409,
        'Cannot remove a listing with an approved, active, or return-pending borrowing.',
      );
    }

    await Notification.deleteMany({ relatedResource: existing._id });
    await BorrowRequest.deleteMany({ resource: existing._id });
    await existing.deleteOne();

    res.json({
      message: 'Resource listing deleted.',
      id: existing._id.toString(),
    });
  } catch (err) {
    next(err);
  }
}
