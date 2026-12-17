import mongoose from 'mongoose'

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254, unique: true },
  passwordHash: { type: String, required: true, select: false },
  status: { type: String, enum: ['active', 'deactivated'], default: 'active', required: true },
  phone: { type: String, trim: true, maxlength: 32, default: '' },
  farmName: { type: String, trim: true, maxlength: 120, default: '' },
  location: { type: String, trim: true, maxlength: 160, default: '' },
  passwordResetTokenHash: { type: String, select: false },
  passwordResetExpiresAt: { type: Date, select: false },
}, { timestamps: true, strict: 'throw' })

userSchema.index({ passwordResetTokenHash: 1, passwordResetExpiresAt: 1 }, { sparse: true })

export const User = mongoose.models.User || mongoose.model('User', userSchema)
