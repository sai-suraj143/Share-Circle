import mongoose from 'mongoose';

export const REQUEST_STATUSES = [
  'PENDING',
  'APPROVED',
  'REJECTED',
  'ACTIVE',
  'RETURN_REQUESTED',
  'COMPLETED',
  'CANCELLED',
  'OVERDUE',
];

export const BLOCKING_PERIOD_STATUSES = [
  'APPROVED',
  'ACTIVE',
  'RETURN_REQUESTED',
  'OVERDUE',
];

const borrowRequestSchema = new mongoose.Schema(
  {
    resource: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Resource',
      required: true,
      index: true,
    },
    borrower: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required.'],
    },
    endDate: {
      type: Date,
      required: [true, 'End date is required.'],
    },
    note: {
      type: String,
      trim: true,
      maxlength: [500, 'Note cannot exceed 500 characters.'],
      default: '',
    },
    status: {
      type: String,
      enum: REQUEST_STATUSES,
      default: 'PENDING',
      index: true,
    },
    handoverAt: {
      type: Date,
      default: null,
    },
    returnInitiatedAt: {
      type: Date,
      default: null,
    },
    returnRequestedAt: {
      type: Date,
      default: null,
    },
    returnConfirmedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    remindersSent: {
      type: [String],
      default: [],
    },
  },
  { timestamps: true },
);

export const BorrowRequest = mongoose.model('BorrowRequest', borrowRequestSchema);
