import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { Resource } from '../models/Resource.js';
import { BorrowRequest } from '../models/BorrowRequest.js';
import { ApiError } from '../middleware/errorHandler.js';
import { signToken } from '../middleware/auth.js';
import { isAllowedCollegeEmail, normalizeEmail } from '../utils/validators.js';

export async function register(req, res, next) {
  try {
    const {
      name,
      email,
      password,
      department,
      semester,
      enrollmentId,
      campusZone,
    } = req.body || {};

    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanEmail = normalizeEmail(email);
    const cleanDept = typeof department === 'string' ? department.trim() : '';

    if (cleanName.length < 2) {
      throw new ApiError(400, 'Full name must be at least 2 characters.');
    }
    if (!isAllowedCollegeEmail(cleanEmail)) {
      const domain = process.env.ALLOWED_EMAIL_DOMAIN || '@paruluniversity.ac.in';
      throw new ApiError(
        400,
        `Registration is restricted to verified ${domain} email addresses.`,
      );
    }
    if (typeof password !== 'string' || password.length < 6) {
      throw new ApiError(400, 'Password must be at least 6 characters.');
    }
    if (cleanDept.length < 2) {
      throw new ApiError(400, 'Department or academic program is required.');
    }

    const existing = await User.findOne({ email: cleanEmail });
    if (existing) {
      throw new ApiError(409, 'An account with this university email already exists.');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: cleanName,
      email: cleanEmail,
      passwordHash,
      department: cleanDept,
      semester: typeof semester === 'string' && semester.trim() ? semester.trim() : '4th Semester',
      enrollmentId: typeof enrollmentId === 'string' ? enrollmentId.trim() : '',
      campusZone:
        typeof campusZone === 'string' && campusZone.trim()
          ? campusZone.trim()
          : 'PIET Academic Block',
      verifiedCampusMember: true,
    });

    const token = signToken(user._id.toString());
    res.status(201).json({
      token,
      user: user.toPublicProfile(),
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};
    const cleanEmail = normalizeEmail(email);

    if (!cleanEmail || typeof password !== 'string' || !password) {
      throw new ApiError(400, 'Email and password are required.');
    }

    const user = await User.findOne({ email: cleanEmail }).select('+passwordHash');
    if (!user) {
      throw new ApiError(401, 'Invalid university email or password.');
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      throw new ApiError(401, 'Invalid university email or password.');
    }

    const token = signToken(user._id.toString());
    res.json({
      token,
      user: user.toPublicProfile(),
    });
  } catch (err) {
    next(err);
  }
}

export async function getMe(req, res, next) {
  try {
    const userId = req.user._id;
    const [itemsSharedCount, activeBorrowingsCount, pendingIncomingCount, pendingOutgoingCount] =
      await Promise.all([
        Resource.countDocuments({ owner: userId }),
        BorrowRequest.countDocuments({
          borrower: userId,
          status: { $in: ['ACTIVE', 'OVERDUE', 'RETURN_REQUESTED'] },
        }),
        BorrowRequest.countDocuments({ owner: userId, status: 'PENDING' }),
        BorrowRequest.countDocuments({ borrower: userId, status: 'PENDING' }),
      ]);

    res.json({
      user: req.user.toPublicProfile(),
      stats: {
        itemsSharedCount,
        activeBorrowingsCount,
        pendingRequestsCount: pendingIncomingCount + pendingOutgoingCount,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getDemoAccounts(req, res, next) {
  try {
    const users = await User.find({
      email: {
        $in: [
          'aarav.mehta22@paruluniversity.ac.in',
          'priya.nair23@paruluniversity.ac.in',
          'rohan.kulkarni22@paruluniversity.ac.in',
        ],
      },
    })
      .select('name email department semester campusZone verifiedCampusMember')
      .sort({ name: 1 });

    res.json({ accounts: users.map((u) => u.toPublicProfile()) });
  } catch (err) {
    next(err);
  }
}
