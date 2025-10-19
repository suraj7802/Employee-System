import mongoose from 'mongoose';

const overtimeSchema = new mongoose.Schema({
  employee: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  date: {
    type: Date,
    required: true
  },
  startTime: {
    type: Date,
    required: true
  },
  endTime: {
    type: Date,
    required: true
  },
  totalHours: {
    type: Number,
    required: true
  },
  reason: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending'
  },
  requestedDate: {
    type: Date,
    default: Date.now
  },
  reviewedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  reviewedDate: {
    type: Date
  },
  reviewComments: {
    type: String
  },
  rate: {
    type: Number, // overtime rate multiplier (e.g., 1.5x)
    default: 1.5
  }
}, {
  timestamps: true
});

// Calculate total hours before saving
overtimeSchema.pre('save', function(next) {
  if (this.startTime && this.endTime) {
    const diffTime = this.endTime - this.startTime;
    this.totalHours = diffTime / (1000 * 60 * 60); // Convert to hours
  }
  next();
});

export default mongoose.model('Overtime', overtimeSchema);