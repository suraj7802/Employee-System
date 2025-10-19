import mongoose from 'mongoose';

const attendanceSchema = new mongoose.Schema({
  employee: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  date: {
    type: Date,
    required: true
  },
  clockIn: {
    type: Date,
    required: true
  },
  clockOut: {
    type: Date
  },
  breakTime: {
    type: Number, // in minutes
    default: 0
  },
  totalHours: {
    type: Number,
    default: 0
  },
  overtime: {
    type: Number, // in hours
    default: 0
  },
  status: {
    type: String,
    enum: ['present', 'absent', 'late', 'half-day'],
    default: 'present'
  },
  notes: {
    type: String
  },
  approvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true
});

// Create compound index for employee and date
attendanceSchema.index({ employee: 1, date: 1 }, { unique: true });

// Calculate total hours before saving
attendanceSchema.pre('save', function(next) {
  if (this.clockIn && this.clockOut) {
    const totalMinutes = (this.clockOut - this.clockIn) / (1000 * 60);
    const workingMinutes = totalMinutes - this.breakTime;
    this.totalHours = workingMinutes / 60;
    
    // Calculate overtime (assuming 8 hours is standard)
    if (this.totalHours > 8) {
      this.overtime = this.totalHours - 8;
    }
  }
  next();
});

export default mongoose.model('Attendance', attendanceSchema);