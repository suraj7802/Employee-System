import { validationResult } from 'express-validator';
import Leave from '../models/Leave.js';
import User from '../models/User.js';

// Leave balance configuration
const LEAVE_BALANCES = {
  sick: 12,
  casual: 12,
  annual: 21,
  maternity: 180,
  paternity: 15,
  emergency: 5
};

// @desc    Get all leave applications
// @route   GET /api/leaves
// @access  Private
export const getLeaves = async (req, res) => {
  try {
    const { page = 1, limit = 10, employee, status, leaveType, startDate, endDate } = req.query;

    // Build filter object
    let filter = {};
    
    // If employee role, only show own leaves
    if (req.user.role === 'employee') {
      filter.employee = req.user.id;
    } else if (employee) {
      filter.employee = employee;
    }

    // If supervisor, only show subordinates' leaves
    if (req.user.role === 'supervisor') {
      const subordinates = await User.find({ supervisor: req.user.id }).select('_id');
      filter.employee = { $in: subordinates.map(sub => sub._id) };
    }

    if (status) filter.status = status;
    if (leaveType) filter.leaveType = leaveType;
    
    if (startDate) {
      filter.startDate = { $gte: new Date(startDate) };
    }
    
    if (endDate) {
      filter.endDate = { ...filter.endDate, $lte: new Date(endDate) };
    }

    const leaves = await Leave.find(filter)
      .populate('employee', 'profile.firstName profile.lastName employeeId department')
      .populate('reviewedBy', 'profile.firstName profile.lastName')
      .sort({ appliedDate: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Leave.countDocuments(filter);

    res.json({
      leaves,
      pagination: {
        current: parseInt(page),
        total: Math.ceil(total / limit),
        count: total
      }
    });
  } catch (error) {
    console.error('Get leaves error:', error);
    res.status(500).json({ message: 'Server error while fetching leave applications' });
  }
};

// @desc    Get leave application by ID
// @route   GET /api/leaves/:id
// @access  Private
export const getLeave = async (req, res) => {
  try {
    const leave = await Leave.findById(req.params.id)
      .populate('employee', 'profile.firstName profile.lastName employeeId department')
      .populate('reviewedBy', 'profile.firstName profile.lastName');

    if (!leave) {
      return res.status(404).json({ message: 'Leave application not found' });
    }

    // Check permissions
    if (req.user.role === 'employee' && leave.employee._id.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }

    if (req.user.role === 'supervisor') {
      const employee = await User.findById(leave.employee._id);
      if (employee.supervisor?.toString() !== req.user.id) {
        return res.status(403).json({ message: 'Access denied' });
      }
    }

    res.json({ leave });
  } catch (error) {
    console.error('Get leave error:', error);
    res.status(500).json({ message: 'Server error while fetching leave application' });
  }
};

// @desc    Apply for leave
// @route   POST /api/leaves
// @access  Private
export const applyLeave = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { leaveType, startDate, endDate, reason } = req.body;

    // Check if user has sufficient leave balance
    const currentYear = new Date().getFullYear();
    const usedLeaves = await Leave.aggregate([
      {
        $match: {
          employee: req.user._id,
          leaveType,
          status: 'approved',
          $expr: { $eq: [{ $year: '$startDate' }, currentYear] }
        }
      },
      { $group: { _id: null, totalDays: { $sum: '$totalDays' } } }
    ]);

    const usedDays = usedLeaves[0]?.totalDays || 0;
    const availableBalance = LEAVE_BALANCES[leaveType] - usedDays;
    
    const requestedDays = Math.ceil((new Date(endDate) - new Date(startDate)) / (1000 * 60 * 60 * 24)) + 1;

    if (requestedDays > availableBalance) {
      return res.status(400).json({ 
        message: `Insufficient leave balance. Available: ${availableBalance} days, Requested: ${requestedDays} days` 
      });
    }

    // Handle file uploads
    const documents = [];
    if (req.files && req.files.length > 0) {
      req.files.forEach(file => {
        documents.push({
          filename: file.originalname,
          path: file.path
        });
      });
    }

    const leave = new Leave({
      employee: req.user.id,
      leaveType,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      reason,
      documents
    });

    await leave.save();
    
    const populatedLeave = await Leave.findById(leave._id)
      .populate('employee', 'profile.firstName profile.lastName employeeId department');

    res.status(201).json({
      message: 'Leave application submitted successfully',
      leave: populatedLeave
    });
  } catch (error) {
    console.error('Apply leave error:', error);
    res.status(500).json({ message: 'Server error while applying for leave' });
  }
};

// @desc    Update leave status (approve/reject)
// @route   PUT /api/leaves/:id
// @access  Private (Admin/Supervisor)
export const updateLeaveStatus = async (req, res) => {
  try {
    const { status, reviewComments } = req.body;

    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status. Must be approved or rejected' });
    }

    const leave = await Leave.findById(req.params.id);
    
    if (!leave) {
      return res.status(404).json({ message: 'Leave application not found' });
    }

    if (leave.status !== 'pending') {
      return res.status(400).json({ message: 'Leave application has already been reviewed' });
    }

    // If supervisor, check if they can review this leave
    if (req.user.role === 'supervisor') {
      const employee = await User.findById(leave.employee);
      if (employee.supervisor?.toString() !== req.user.id) {
        return res.status(403).json({ message: 'Access denied' });
      }
    }

    leave.status = status;
    leave.reviewedBy = req.user.id;
    leave.reviewedDate = new Date();
    leave.reviewComments = reviewComments;

    await leave.save();
    
    const populatedLeave = await Leave.findById(leave._id)
      .populate('employee', 'profile.firstName profile.lastName employeeId department')
      .populate('reviewedBy', 'profile.firstName profile.lastName');

    res.json({
      message: `Leave application ${status} successfully`,
      leave: populatedLeave
    });
  } catch (error) {
    console.error('Update leave status error:', error);
    res.status(500).json({ message: 'Server error while updating leave status' });
  }
};

// @desc    Delete leave application
// @route   DELETE /api/leaves/:id
// @access  Private
export const deleteLeave = async (req, res) => {
  try {
    const leave = await Leave.findById(req.params.id);
    
    if (!leave) {
      return res.status(404).json({ message: 'Leave application not found' });
    }

    // Check permissions - only employee can delete their own pending applications
    if (req.user.role === 'employee') {
      if (leave.employee.toString() !== req.user.id) {
        return res.status(403).json({ message: 'Access denied' });
      }
      if (leave.status !== 'pending') {
        return res.status(400).json({ message: 'Cannot delete a reviewed leave application' });
      }
    }

    await Leave.findByIdAndDelete(req.params.id);

    res.json({ message: 'Leave application deleted successfully' });
  } catch (error) {
    console.error('Delete leave error:', error);
    res.status(500).json({ message: 'Server error while deleting leave application' });
  }
};

// @desc    Get leave balance
// @route   GET /api/leaves/balance
// @access  Private
export const getLeaveBalance = async (req, res) => {
  try {
    const currentYear = new Date().getFullYear();
    const { employee } = req.query;
    
    let employeeId = req.user.id;
    
    // If admin/supervisor requesting for another employee
    if (employee && req.user.role !== 'employee') {
      employeeId = employee;
    }

    const leaveTypes = Object.keys(LEAVE_BALANCES);
    const balance = {};

    for (const leaveType of leaveTypes) {
      const usedLeaves = await Leave.aggregate([
        {
          $match: {
            employee: employeeId,
            leaveType,
            status: 'approved',
            $expr: { $eq: [{ $year: '$startDate' }, currentYear] }
          }
        },
        { $group: { _id: null, totalDays: { $sum: '$totalDays' } } }
      ]);

      const usedDays = usedLeaves[0]?.totalDays || 0;
      balance[leaveType] = {
        total: LEAVE_BALANCES[leaveType],
        used: usedDays,
        remaining: LEAVE_BALANCES[leaveType] - usedDays
      };
    }

    res.json({ balance });
  } catch (error) {
    console.error('Get leave balance error:', error);
    res.status(500).json({ message: 'Server error while fetching leave balance' });
  }
};

// @desc    Get leave statistics
// @route   GET /api/leaves/stats
// @access  Private
export const getLeaveStats = async (req, res) => {
  try {
    const { startDate, endDate, employee } = req.query;
    
    let filter = {};
    
    // Date range filter
    if (startDate && endDate) {
      filter.startDate = { $gte: new Date(startDate) };
      filter.endDate = { $lte: new Date(endDate) };
    } else {
      // Default to current year
      const currentYear = new Date().getFullYear();
      filter.$expr = { $eq: [{ $year: '$startDate' }, currentYear] };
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

    const stats = await Leave.aggregate([
      { $match: filter },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalDays: { $sum: '$totalDays' }
        }
      }
    ]);

    const leaveTypeStats = await Leave.aggregate([
      { $match: { ...filter, status: 'approved' } },
      {
        $group: {
          _id: '$leaveType',
          count: { $sum: 1 },
          totalDays: { $sum: '$totalDays' }
        }
      }
    ]);

    const result = {
      statusStats: stats.reduce((acc, stat) => {
        acc[stat._id] = { count: stat.count, totalDays: stat.totalDays };
        return acc;
      }, {}),
      leaveTypeStats: leaveTypeStats.reduce((acc, stat) => {
        acc[stat._id] = { count: stat.count, totalDays: stat.totalDays };
        return acc;
      }, {})
    };

    res.json({ stats: result });
  } catch (error) {
    console.error('Get leave stats error:', error);
    res.status(500).json({ message: 'Server error while fetching leave statistics' });
  }
};