import { validationResult } from 'express-validator';
import Overtime from '../models/Overtime.js';
import User from '../models/User.js';

// @desc    Get all overtime requests
// @route   GET /api/overtime
// @access  Private
export const getOvertime = async (req, res) => {
  try {
    const { page = 1, limit = 10, employee, status, startDate, endDate } = req.query;

    // Build filter object
    let filter = {};
    
    // If employee role, only show own requests
    if (req.user.role === 'employee') {
      filter.employee = req.user.id;
    } else if (employee) {
      filter.employee = employee;
    }

    // If supervisor, only show subordinates' requests
    if (req.user.role === 'supervisor') {
      const subordinates = await User.find({ supervisor: req.user.id }).select('_id');
      filter.employee = { $in: subordinates.map(sub => sub._id) };
    }

    if (status) filter.status = status;
    
    if (startDate) {
      filter.date = { $gte: new Date(startDate) };
    }
    
    if (endDate) {
      filter.date = { ...filter.date, $lte: new Date(endDate) };
    }

    const overtime = await Overtime.find(filter)
      .populate('employee', 'profile.firstName profile.lastName employeeId department')
      .populate('reviewedBy', 'profile.firstName profile.lastName')
      .sort({ requestedDate: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Overtime.countDocuments(filter);

    res.json({
      overtime,
      pagination: {
        current: parseInt(page),
        total: Math.ceil(total / limit),
        count: total
      }
    });
  } catch (error) {
    console.error('Get overtime error:', error);
    res.status(500).json({ message: 'Server error while fetching overtime requests' });
  }
};

// @desc    Get overtime request by ID
// @route   GET /api/overtime/:id
// @access  Private
export const getOvertimeRequest = async (req, res) => {
  try {
    const overtime = await Overtime.findById(req.params.id)
      .populate('employee', 'profile.firstName profile.lastName employeeId department')
      .populate('reviewedBy', 'profile.firstName profile.lastName');

    if (!overtime) {
      return res.status(404).json({ message: 'Overtime request not found' });
    }

    // Check permissions
    if (req.user.role === 'employee' && overtime.employee._id.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }

    if (req.user.role === 'supervisor') {
      const employee = await User.findById(overtime.employee._id);
      if (employee.supervisor?.toString() !== req.user.id) {
        return res.status(403).json({ message: 'Access denied' });
      }
    }

    res.json({ overtime });
  } catch (error) {
    console.error('Get overtime request error:', error);
    res.status(500).json({ message: 'Server error while fetching overtime request' });
  }
};

// @desc    Request overtime
// @route   POST /api/overtime
// @access  Private
export const requestOvertime = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { date, startTime, endTime, reason } = req.body;

    // Check if overtime request already exists for this date
    const existingRequest = await Overtime.findOne({
      employee: req.user.id,
      date: new Date(date)
    });

    if (existingRequest) {
      return res.status(400).json({ message: 'Overtime request already exists for this date' });
    }

    // Validate start and end times
    const start = new Date(startTime);
    const end = new Date(endTime);
    
    if (start >= end) {
      return res.status(400).json({ message: 'End time must be after start time' });
    }

    const overtime = new Overtime({
      employee: req.user.id,
      date: new Date(date),
      startTime: start,
      endTime: end,
      reason
    });

    await overtime.save();
    
    const populatedOvertime = await Overtime.findById(overtime._id)
      .populate('employee', 'profile.firstName profile.lastName employeeId department');

    res.status(201).json({
      message: 'Overtime request submitted successfully',
      overtime: populatedOvertime
    });
  } catch (error) {
    console.error('Request overtime error:', error);
    res.status(500).json({ message: 'Server error while requesting overtime' });
  }
};

// @desc    Update overtime status (approve/reject)
// @route   PUT /api/overtime/:id
// @access  Private (Admin/Supervisor)
export const updateOvertimeStatus = async (req, res) => {
  try {
    const { status, reviewComments, rate } = req.body;

    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status. Must be approved or rejected' });
    }

    const overtime = await Overtime.findById(req.params.id);
    
    if (!overtime) {
      return res.status(404).json({ message: 'Overtime request not found' });
    }

    if (overtime.status !== 'pending') {
      return res.status(400).json({ message: 'Overtime request has already been reviewed' });
    }

    // If supervisor, check if they can review this request
    if (req.user.role === 'supervisor') {
      const employee = await User.findById(overtime.employee);
      if (employee.supervisor?.toString() !== req.user.id) {
        return res.status(403).json({ message: 'Access denied' });
      }
    }

    overtime.status = status;
    overtime.reviewedBy = req.user.id;
    overtime.reviewedDate = new Date();
    overtime.reviewComments = reviewComments;
    
    if (rate && status === 'approved') {
      overtime.rate = rate;
    }

    await overtime.save();
    
    const populatedOvertime = await Overtime.findById(overtime._id)
      .populate('employee', 'profile.firstName profile.lastName employeeId department')
      .populate('reviewedBy', 'profile.firstName profile.lastName');

    res.json({
      message: `Overtime request ${status} successfully`,
      overtime: populatedOvertime
    });
  } catch (error) {
    console.error('Update overtime status error:', error);
    res.status(500).json({ message: 'Server error while updating overtime status' });
  }
};

// @desc    Delete overtime request
// @route   DELETE /api/overtime/:id
// @access  Private
export const deleteOvertime = async (req, res) => {
  try {
    const overtime = await Overtime.findById(req.params.id);
    
    if (!overtime) {
      return res.status(404).json({ message: 'Overtime request not found' });
    }

    // Check permissions - only employee can delete their own pending requests
    if (req.user.role === 'employee') {
      if (overtime.employee.toString() !== req.user.id) {
        return res.status(403).json({ message: 'Access denied' });
      }
      if (overtime.status !== 'pending') {
        return res.status(400).json({ message: 'Cannot delete a reviewed overtime request' });
      }
    }

    await Overtime.findByIdAndDelete(req.params.id);

    res.json({ message: 'Overtime request deleted successfully' });
  } catch (error) {
    console.error('Delete overtime error:', error);
    res.status(500).json({ message: 'Server error while deleting overtime request' });
  }
};

// @desc    Get overtime statistics
// @route   GET /api/overtime/stats
// @access  Private
export const getOvertimeStats = async (req, res) => {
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

    const stats = await Overtime.aggregate([
      { $match: filter },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalHours: { $sum: '$totalHours' }
        }
      }
    ]);

    const monthlyStats = await Overtime.aggregate([
      { $match: { ...filter, status: 'approved' } },
      {
        $group: {
          _id: { 
            month: { $month: '$date' },
            year: { $year: '$date' }
          },
          count: { $sum: 1 },
          totalHours: { $sum: '$totalHours' }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } }
    ]);

    const result = {
      statusStats: stats.reduce((acc, stat) => {
        acc[stat._id] = { count: stat.count, totalHours: stat.totalHours };
        return acc;
      }, {}),
      monthlyStats
    };

    res.json({ stats: result });
  } catch (error) {
    console.error('Get overtime stats error:', error);
    res.status(500).json({ message: 'Server error while fetching overtime statistics' });
  }
};