import mongoose from 'mongoose';
import {
  RESOURCE_CATEGORIES,
  RESOURCE_CONDITIONS,
  RESOURCE_STATUSES,
} from '../models/Resource.js';

export function isValidObjectId(value) {
  return mongoose.Types.ObjectId.isValid(value);
}

export function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

export function isAllowedCollegeEmail(email) {
  const normalized = normalizeEmail(email);
  const allowedDomain = (
    process.env.ALLOWED_EMAIL_DOMAIN || '@paruluniversity.ac.in'
  )
    .trim()
    .toLowerCase();

  const basicFormat = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized);
  if (!basicFormat) return false;

  return normalized.endsWith(allowedDomain);
}

export function isSafeImageUrl(url) {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 1000) return false;

  // Allow relative local assets or http/https image URLs; block javascript:/data: etc.
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function validateResourcePayload(body, { partial = false } = {}) {
  const errors = [];
  const data = {};

  if (!partial || body.title !== undefined) {
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (title.length < 4 || title.length > 120) {
      errors.push('Title must be between 4 and 120 characters.');
    } else {
      data.title = title;
    }
  }

  if (!partial || body.description !== undefined) {
    const description =
      typeof body.description === 'string' ? body.description.trim() : '';
    if (description.length < 12 || description.length > 1200) {
      errors.push('Description must be between 12 and 1200 characters.');
    } else {
      data.description = description;
    }
  }

  if (!partial || body.category !== undefined) {
    if (!RESOURCE_CATEGORIES.includes(body.category)) {
      errors.push(
        `Category must be one of: ${RESOURCE_CATEGORIES.join(', ')}.`,
      );
    } else {
      data.category = body.category;
    }
  }

  if (!partial || body.condition !== undefined) {
    if (!RESOURCE_CONDITIONS.includes(body.condition)) {
      errors.push(
        `Condition must be one of: ${RESOURCE_CONDITIONS.join(', ')}.`,
      );
    } else {
      data.condition = body.condition;
    }
  }

  if (!partial || body.imageUrl !== undefined) {
    const imageUrl =
      typeof body.imageUrl === 'string' ? body.imageUrl.trim() : '';
    if (!isSafeImageUrl(imageUrl)) {
      errors.push(
        'Image URL must be a valid http(s) URL or local path starting with /.',
      );
    } else {
      data.imageUrl = imageUrl;
    }
  }

  if (!partial || body.pickupLocation !== undefined) {
    const pickupLocation =
      typeof body.pickupLocation === 'string' ? body.pickupLocation.trim() : '';
    if (pickupLocation.length < 3 || pickupLocation.length > 120) {
      errors.push('Pickup location must be between 3 and 120 characters.');
    } else {
      data.pickupLocation = pickupLocation;
    }
  }

  if (body.maxLoanDays !== undefined) {
    const days = Number(body.maxLoanDays);
    if (!Number.isInteger(days) || days < 1 || days > 30) {
      errors.push('Max loan duration must be an integer between 1 and 30 days.');
    } else {
      data.maxLoanDays = days;
    }
  } else if (!partial) {
    data.maxLoanDays = 7;
  }

  if (body.status !== undefined) {
    if (!RESOURCE_STATUSES.includes(body.status)) {
      errors.push(
        `Status must be one of: ${RESOURCE_STATUSES.join(', ')}.`,
      );
    } else {
      data.status = body.status;
    }
  }

  return { errors, data };
}
