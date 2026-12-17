import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Full name is required.'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters.'],
      maxlength: [80, 'Name cannot exceed 80 characters.'],
    },
    email: {
      type: String,
      required: [true, 'University email is required.'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    department: {
      type: String,
      required: [true, 'Department is required.'],
      trim: true,
      maxlength: [100, 'Department cannot exceed 100 characters.'],
    },
    semester: {
      type: String,
      trim: true,
      default: '4th Semester',
      maxlength: [40, 'Semester cannot exceed 40 characters.'],
    },
    enrollmentId: {
      type: String,
      trim: true,
      default: '',
      maxlength: [30, 'Enrollment ID cannot exceed 30 characters.'],
    },
    campusZone: {
      type: String,
      trim: true,
      default: 'PIET Academic Block',
      maxlength: [80, 'Campus zone cannot exceed 80 characters.'],
    },
    verifiedCampusMember: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true },
);

userSchema.methods.toPublicProfile = function toPublicProfile() {
  return {
    id: this._id.toString(),
    name: this.name,
    email: this.email,
    department: this.department,
    semester: this.semester,
    enrollmentId: this.enrollmentId,
    campusZone: this.campusZone,
    verifiedCampusMember: this.verifiedCampusMember,
    createdAt: this.createdAt,
  };
};

export const User = mongoose.model('User', userSchema);
