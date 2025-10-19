import { validationResult } from 'express-validator';
import Attendance from '../models/Attendance.js';
import User from '../models/User.js';

// @desc    Clock in
// @route   POST /api/attendance/clock-in
// @access  Private
export const clockIn = async (req, res) => {
  try {
    const today = new Date();
    const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    
    // Check if already clocked in today
    const existingAttendance = await Attendance.findOne({
      employee: req.user.id,
      date: { $gte: startOfDay, $lt: new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000) }
    });

    if (existingAttendance) {
      return res.status(400).json({ message: 'Already clocked in today' });
    }

    const attendance = new Attendance({
      employee: req.user.id,
      date: startOfDay,
      clockIn: new Date(),
      status: 'present'
    });

    // Check if late (assuming work starts at 9 AM)
    const nineAM = new Date(startOfDay);
    nineAM.setHours(9, 0, 0, 0);
    
    if (attendance.clockIn > nineAM) {
      attendance.status = 'late';
    }

    await attendance.save();
    
    const populatedAttendance = await Attendance.findById(attendance._id)
      .populate('employee', 'profile.firstName profile.lastName employeeId');

    res.status(201).json({
      message: 'Clocked in successfully',
      attendance: populatedAttendance
    });
  } catch (error) {
    console.error('Clock in error:', error);
    res.status(500).json({ message: 'Server error while clocking in' });
  }
};

// @desc    Clock out
// @route   PUT /api/attendance/clock-out
// @access  Private
export const clockOut = async (req, res) => {
  try {
    const today = new Date();
    const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    
    const attendance = await Attendance.findOne({
      employee: req.user.id,
      date: { $gte: startOfDay, $lt: new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000) }
    });

    if (!attendance) {
      return res.status(404).json({ message: 'No clock-in record found for today' });
    }

    if (attendance.clockOut) {
      return res.status(400).json({ message: 'Already clocked out today' });
    }

    attendance.clockOut = new Date();
    await attendance.save();
    
    const populatedAttendance = await Attendance.findById(attendance._id)
      .populate('employee', 'profile.firstName profile.lastName employeeId');

    res.json({
      message: 'Clocked out successfully',
      attendance: populatedAttendance
    });
  } catch (error) {
    console.error('Clock out error:', error);
    res.status(500).json({ message: 'Server error while clocking out' });
  }
};

// @desc    Get attendance records
// @route   GET /api/attendance
// @access  Private
export const getAttendance = async (req, res) => {
  try {
    const { page = 1, limit = 10, employee, startDate, endDate, status } = req.query;

    // Build filter object
    let filter = {};
    
    // If employee role, only show own records
    if (req.user.role === 'employee') {
      filter.employee = req.user.id;
    } else if (employee) {
      filter.employee = employee;
    }

    // If supervisor, only show subordinates' records
    if (req.user.role === 'supervisor') {
      const subordinates = await User.find({ supervisor: req.user.id }).select('_id');
      filter.employee = { $in: subordinates.map(sub => sub._id) };
    }

    if (startDate) {
      filter.date = { $gte: new Date(startDate) };
    }
    
    if (endDate) {
      filter.date = { ...filter.date, $lte: new Date(endDate) };
    }

    if (status) {
      filter.status = status;
    }

    const attendance = await Attendance.find(filter)
      .populate('employee', 'profile.firstName profile.lastName employeeId department')
      .populate('approvedBy', 'profile.firstName profile.lastName')
      .sort({ date: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Attendance.countDocuments(filter);

    res.json({
      attendance,
      pagination: {
        current: parseInt(page),
        total: Math.ceil(total / limit),
        count: total
      }
    });
  } catch (error) {
    console.error('Get attendance error:', error);
    res.status(500).json({ message: 'Server error while fetching attendance records' });
  }
};

// @desc    Get today's attendance status
// @route   GET /api/attendance/today
// @access  Private
export const getTodayAttendance = async (req, res) => {
  try {
    const today = new Date();
    const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    
    const attendance = await Attendance.findOne({
      employee: req.user.id,
      date: { $gte: startOfDay, $lt: new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000) }
    }).populate('employee', 'profile.firstName profile.lastName employeeId');

    res.json({ attendance });
  } catch (error) {
    console.error('Get today attendance error:', error);
    res.status(500).json({ message: 'Server error while fetching today\'s attendance' });
  }
};

// @desc    Update attendance record
// @route   PUT /api/attendance/:id
// @access  Private (Admin/Supervisor)
export const updateAttendance = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { clockIn, clockOut, breakTime, status, notes } = req.body;

    const attendance = await Attendance.findByIdAndUpdate(
      req.params.id,
      { clockIn, clockOut, breakTime, status, notes, approvedBy: req.user.id },
      { new: true, runValidators: true }
    ).populate('employee', 'profile.firstName profile.lastName employeeId')
     .populate('approvedBy', 'profile.firstName profile.lastName');

    if (!attendance) {
      return res.status(404).json({ message: 'Attendance record not found' });
    }

    res.json({
      message: 'Attendance updated successfully',
      attendance
    });
  } catch (error) {
    console.error('Update attendance error:', error);
    res.status(500).json({ message: 'Server error while updating attendance' });
  }
};

// @desc    Get attendance statistics
// @route   GET /api/attendance/stats
// @access  Private
export const getAttendanceStats = async (req, res) => {
  try {
    const { startDate, endDate, employee } = req.query;
    
    let filter = {};
    
    // Date range filter
    if (startDate && endDate) {
      filter.date = { $gte: new Date(startDate), $lte: new Date(endDate) };
    } else {
      // Default to current month
      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      filter.date = { $gte: startOfMonth, $lte: endOfMonth };
    }

    // Employee filter
    if (req.user.role === 'employee') {
      filter.employee = req.user.id;
    } else if (employee) {
      filter.employee = employee;
    }

    // If supervisor, only show subordinates' stats
    if (req.user.role === 'supervisor' && !employee) {
      const subordinates = await User.find({ supervisor: req.user.id }).select('_id');
      filter.employee = { $in: subordinates.map(sub => sub._id) };
    }

    const stats = await Attendance.aggregate([
      { $match: filter },
      {
        $group: {
          _id: null,
          totalDays: { $sum: 1 },
          presentDays: { $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] } },
          lateDays: { $sum: { $cond: [{ $eq: ['$status', 'late'] }, 1, 0] } },
          absentDays: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } },
          halfDays: { $sum: { $cond: [{ $eq: ['$status', 'half-day'] }, 1, 0] } },
          totalHours: { $sum: '$totalHours' },
          totalOvertime: { $sum: '$overtime' }
        }
      }
    ]);

    const result = stats[0] || {
      totalDays: 0,
      presentDays: 0,
      lateDays: 0,
      absentDays: 0,
      halfDays: 0,
      totalHours: 0,
      totalOvertime: 0
    };

    // Calculate attendance percentage
    result.attendancePercentage = result.totalDays > 0 
      ? ((result.presentDays + result.lateDays) / result.totalDays * 100).toFixed(2)
      : 0;

    res.json({ stats: result });
  } catch (error) {
    console.error('Get attendance stats error:', error);
    res.status(500).json({ message: 'Server error while fetching attendance statistics' });
  }
};