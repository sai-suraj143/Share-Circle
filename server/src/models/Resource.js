import mongoose from 'mongoose';

export const RESOURCE_CATEGORIES = [
  'Textbooks',
  'Electronics',
  'Lab Gear',
  'Sports',
  'Dorm & Studio',
];

export const RESOURCE_CONDITIONS = ['Like New', 'Good', 'Fair'];

export const RESOURCE_STATUSES = ['available', 'borrowed', 'unavailable'];

const resourceSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Resource owner is required.'],
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Resource title is required.'],
      trim: true,
      minlength: [4, 'Title must be at least 4 characters.'],
      maxlength: [120, 'Title cannot exceed 120 characters.'],
    },
    description: {
      type: String,
      required: [true, 'Resource description is required.'],
      trim: true,
      minlength: [12, 'Description must be at least 12 characters.'],
      maxlength: [1200, 'Description cannot exceed 1200 characters.'],
    },
    category: {
      type: String,
      required: [true, 'Category is required.'],
      enum: {
        values: RESOURCE_CATEGORIES,
        message: 'Invalid resource category.',
      },
      index: true,
    },
    condition: {
      type: String,
      required: [true, 'Condition is required.'],
      enum: {
        values: RESOURCE_CONDITIONS,
        message: 'Invalid resource condition.',
      },
    },
    imageUrl: {
      type: String,
      required: [true, 'Resource image URL is required.'],
      trim: true,
      maxlength: [1000, 'Image URL cannot exceed 1000 characters.'],
    },
    pickupLocation: {
      type: String,
      required: [true, 'Pickup location is required.'],
      trim: true,
      minlength: [3, 'Pickup location must be at least 3 characters.'],
      maxlength: [120, 'Pickup location cannot exceed 120 characters.'],
    },
    maxLoanDays: {
      type: Number,
      required: true,
      min: [1, 'Minimum loan duration is 1 day.'],
      max: [30, 'Maximum loan duration is 30 days.'],
      default: 7,
    },
    status: {
      type: String,
      enum: {
        values: RESOURCE_STATUSES,
        message: 'Invalid resource status.',
      },
      default: 'available',
      index: true,
    },
  },
  { timestamps: true },
);

export const Resource = mongoose.model('Resource', resourceSchema);
