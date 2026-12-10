const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, trim: true, lowercase: true, maxlength: 120 },
    passwordHash: { type: String, required: true },
    // 4-digit PIN for switching accounts on a shared device (stored hashed, like the password)
    pinHash: { type: String, default: null },
    pinFails: { type: Number, default: 0 },
    pinLockedUntil: { type: Date, default: null }
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', UserSchema);
