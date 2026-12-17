import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { ApiError } from './errorHandler.js';

export function signToken(userId) {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not configured.');
  }
  return jwt.sign({ sub: userId }, secret, { expiresIn: '7d' });
}

export async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) {
      throw new ApiError(401, 'Authentication required. Please sign in.');
    }

    const token = header.slice(7).trim();
    if (!token) {
      throw new ApiError(401, 'Authentication token missing.');
    }

    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      throw new ApiError(401, 'Session expired or invalid. Please sign in again.');
    }

    const user = await User.findById(payload.sub);
    if (!user) {
      throw new ApiError(401, 'Authenticated user account no longer exists.');
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}
