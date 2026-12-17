import mongoose from 'mongoose'

const userSessionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  tokenHash: { type: String, required: true, unique: true, select: false },
  csrfTokenHash: { type: String, required: true, select: false },
  expiresAt: { type: Date, required: true },
  lastSeenAt: { type: Date, required: true, default: Date.now },
}, { timestamps: true, strict: 'throw' })

userSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })
userSessionSchema.index({ userId: 1, expiresAt: 1 })

export const UserSession = mongoose.models.UserSession || mongoose.model('UserSession', userSessionSchema)
