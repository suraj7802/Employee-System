import { validationResult } from 'express-validator';
import Salary from '../models/Salary.js';
import User from '../models/User.js';
import Attendance from '../models/Attendance.js';
import Overtime from '../models/Overtime.js';

// @desc    Get all salary records
// @route   GET /api/salary
// @access  Private
export const getSalaries = async (req, res) => {
  try {
    const { page = 1, limit = 10, employee, month, year, status } = req.query;

    // Build filter object
    let filter = {};
    
    // If employee role, only show own salary records
    if (req.user.role === 'employee') {
      filter.employee = req.user.id;
    } else if (employee) {
      filter.employee = employee;
    }

    // If supervisor, only show subordinates' salary records
    if (req.user.role === 'supervisor') {
      const subordinates = await User.find({ supervisor: req.user.id }).select('_id');
      filter.employee = { $in: subordinates.map(sub => sub._id) };
    }

    if (month) filter.month = month;
    if (year) filter.year = year;
    if (status) filter.status = status;

    const salaries = await Salary.find(filter)
      .populate('employee', 'profile.firstName profile.lastName employeeId department designation')
      .sort({ year: -1, month: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Salary.countDocuments(filter);

    res.json({
      salaries,
      pagination: {
        current: parseInt(page),
        total: Math.ceil(total / limit),
        count: total
      }
    });
  } catch (error) {
    console.error('Get salaries error:', error);
    res.status(500).json({ message: 'Server error while fetching salary records' });
  }
};

// @desc    Get salary record by ID
// @route   GET /api/salary/:id
// @access  Private
export const getSalary = async (req, res) => {
  try {
    const salary = await Salary.findById(req.params.id)
      .populate('employee', 'profile.firstName profile.lastName employeeId department designation');

    if (!salary) {
      return res.status(404).json({ message: 'Salary record not found' });
    }

    // Check permissions
    if (req.user.role === 'employee' && salary.employee._id.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }

    if (req.user.role === 'supervisor') {
      const employee = await User.findById(salary.employee._id);
      if (employee.supervisor?.toString() !== req.user.id) {
        return res.status(403).json({ message: 'Access denied' });
      }
    }

    res.json({ salary });
  } catch (error) {
    console.error('Get salary error:', error);
    res.status(500).json({ message: 'Server error while fetching salary record' });
  }
};

// @desc    Generate salary
// @route   POST /api/salary
// @access  Private (Admin/Supervisor)
export const generateSalary = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { employee: employeeId, month, year } = req.body;

    // Check if salary already exists
    const existingSalary = await Salary.findOne({ employee: employeeId, month, year });
    if (existingSalary) {
      return res.status(400).json({ message: 'Salary already generated for this period' });
    }

    // Get employee details
    const employee = await User.findById(employeeId);
    if (!employee) {
      return res.status(404).json({ message: 'Employee not found' });
    }

    // Calculate attendance data
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0);
    
    const attendanceData = await Attendance.aggregate([
      {
        $match: {
          employee: employee._id,
          date: { $gte: startDate, $lte: endDate }
        }
      },
      {
        $group: {
          _id: null,
          totalDays: { $sum: 1 },
          presentDays: { $sum: { $cond: [{ $in: ['$status', ['present', 'late']] }, 1, 0] } },
          absentDays: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } },
          overtimeHours: { $sum: '$overtime' }
        }
      }
    ]);

    const attendance = attendanceData[0] || {
      totalDays: 0,
      presentDays: 0,
      absentDays: 0,
      overtimeHours: 0
    };

    // Calculate total working days in month (excluding weekends)
    const totalWorkingDays = calculateWorkingDays(startDate, endDate);

    // Get approved overtime
    const approvedOvertime = await Overtime.aggregate([
      {
        $match: {
          employee: employee._id,
          date: { $gte: startDate, $lte: endDate },
          status: 'approved'
        }
      },
      {
        $group: {
          _id: null,
          totalHours: { $sum: '$totalHours' },
          totalAmount: { $sum: { $multiply: ['$totalHours', { $multiply: [employee.salary.basic / (totalWorkingDays * 8), '$rate'] }] } }
        }
      }
    ]);

    const overtime = approvedOvertime[0] || { totalHours: 0, totalAmount: 0 };

    // Calculate salary components
    const basicSalary = employee.salary.basic;
    const dailySalary = basicSalary / totalWorkingDays;
    const deductionForAbsence = attendance.absentDays * dailySalary;

    const allowances = {
      hra: employee.salary.allowances.hra || 0,
      transport: employee.salary.allowances.transport || 0,
      medical: employee.salary.allowances.medical || 0,
      overtime: overtime.totalAmount,
      other: employee.salary.allowances.other || 0
    };

    // Calculate PF (12% of basic) and ESI (1.75% of gross up to limit)
    const pfDeduction = basicSalary * 0.12;
    const grossForESI = basicSalary + allowances.hra + allowances.transport + allowances.medical;
    const esiDeduction = grossForESI <= 21000 ? grossForESI * 0.0175 : 0;

    const deductions = {
      pf: pfDeduction,
      esi: esiDeduction,
      tax: employee.salary.deductions.tax || 0,
      lateDeduction: deductionForAbsence,
      other: employee.salary.deductions.other || 0
    };

    const salaryData = {
      employee: employeeId,
      month,
      year,
      basicSalary,
      allowances,
      deductions,
      attendance: {
        totalWorkingDays,
        presentDays: attendance.presentDays,
        absentDays: attendance.absentDays,
        leaveDays: 0, // Calculate from leave records if needed
        overtimeHours: overtime.totalHours
      },
      status: 'generated'
    };

    const salary = new Salary(salaryData);
    await salary.save();

    const populatedSalary = await Salary.findById(salary._id)
      .populate('employee', 'profile.firstName profile.lastName employeeId department designation');

    res.status(201).json({
      message: 'Salary generated successfully',
      salary: populatedSalary
    });
  } catch (error) {
    console.error('Generate salary error:', error);
    res.status(500).json({ message: 'Server error while generating salary' });
  }
};

// @desc    Update salary
// @route   PUT /api/salary/:id
// @access  Private (Admin/Supervisor)
export const updateSalary = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { allowances, deductions, attendance, status } = req.body;

    const salary = await Salary.findByIdAndUpdate(
      req.params.id,
      { allowances, deductions, attendance, status },
      { new: true, runValidators: true }
    ).populate('employee', 'profile.firstName profile.lastName employeeId department designation');

    if (!salary) {
      return res.status(404).json({ message: 'Salary record not found' });
    }

    res.json({
      message: 'Salary updated successfully',
      salary
    });
  } catch (error) {
    console.error('Update salary error:', error);
    res.status(500).json({ message: 'Server error while updating salary' });
  }
};

// @desc    Delete salary record
// @route   DELETE /api/salary/:id
// @access  Private (Admin/Supervisor)
export const deleteSalary = async (req, res) => {
  try {
    const salary = await Salary.findById(req.params.id);
    
    if (!salary) {
      return res.status(404).json({ message: 'Salary record not found' });
    }

    if (salary.status === 'paid') {
      return res.status(400).json({ message: 'Cannot delete a paid salary record' });
    }

    await Salary.findByIdAndDelete(req.params.id);

    res.json({ message: 'Salary record deleted successfully' });
  } catch (error) {
    console.error('Delete salary error:', error);
    res.status(500).json({ message: 'Server error while deleting salary record' });
  }
};

// @desc    Get salary slip
// @route   GET /api/salary/:id/slip
// @access  Private
export const getSalarySlip = async (req, res) => {
  try {
    const salary = await Salary.findById(req.params.id)
      .populate('employee', 'profile.firstName profile.lastName employeeId department designation joiningDate');

    if (!salary) {
      return res.status(404).json({ message: 'Salary record not found' });
    }

    // Check permissions
    if (req.user.role === 'employee' && salary.employee._id.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Generate salary slip data
    const salarySlip = {
      employee: salary.employee,
      period: `${getMonthName(salary.month)} ${salary.year}`,
      generatedDate: salary.generatedDate,
      earnings: {
        basicSalary: salary.basicSalary,
        hra: salary.allowances.hra,
        transport: salary.allowances.transport,
        medical: salary.allowances.medical,
        overtime: salary.allowances.overtime,
        other: salary.allowances.other,
        total: salary.grossSalary
      },
      deductions: {
        pf: salary.deductions.pf,
        esi: salary.deductions.esi,
        tax: salary.deductions.tax,
        lateDeduction: salary.deductions.lateDeduction,
        other: salary.deductions.other,
        total: Object.values(salary.deductions).reduce((sum, val) => sum + val, 0)
      },
      netSalary: salary.netSalary,
      attendance: salary.attendance
    };

    res.json({ salarySlip });
  } catch (error) {
    console.error('Get salary slip error:', error);
    res.status(500).json({ message: 'Server error while fetching salary slip' });
  }
};

// @desc    Get salary statistics
// @route   GET /api/salary/stats
// @access  Private (Admin/Supervisor)
export const getSalaryStats = async (req, res) => {
  try {
    const { year = new Date().getFullYear() } = req.query;

    let filter = { year: parseInt(year) };
    
    // If supervisor, only show subordinates' stats
    if (req.user.role === 'supervisor') {
      const subordinates = await User.find({ supervisor: req.user.id }).select('_id');
      filter.employee = { $in: subordinates.map(sub => sub._id) };
    }

    const stats = await Salary.aggregate([
      { $match: filter },
      {
        $group: {
          _id: '$month',
          totalSalaries: { $sum: '$netSalary' },
          count: { $sum: 1 },
          avgSalary: { $avg: '$netSalary' }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    const statusStats = await Salary.aggregate([
      { $match: filter },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalAmount: { $sum: '$netSalary' }
        }
      }
    ]);

    const departmentStats = await Salary.aggregate([
      { $match: filter },
      {
        $lookup: {
          from: 'users',
          localField: 'employee',
          foreignField: '_id',
          as: 'employeeData'
        }
      },
      { $unwind: '$employeeData' },
      {
        $group: {
          _id: '$employeeData.department',
          totalSalaries: { $sum: '$netSalary' },
          count: { $sum: 1 },
          avgSalary: { $avg: '$netSalary' }
        }
      }
    ]);

    res.json({
      stats: {
        monthly: stats,
        status: statusStats.reduce((acc, stat) => {
          acc[stat._id] = { count: stat.count, totalAmount: stat.totalAmount };
          return acc;
        }, {}),
        department: departmentStats
      }
    });
  } catch (error) {
    console.error('Get salary stats error:', error);
    res.status(500).json({ message: 'Server error while fetching salary statistics' });
  }
};

// Helper functions
function calculateWorkingDays(startDate, endDate) {
  let count = 0;
  const current = new Date(startDate);
  
  while (current <= endDate) {
    const dayOfWeek = current.getDay();
    if (dayOfWeek !== 0 && dayOfWeek !== 6) { // Exclude Sunday (0) and Saturday (6)
      count++;
    }
    current.setDate(current.getDate() + 1);
  }
  
  return count;
}

function getMonthName(monthNumber) {
  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  return months[monthNumber - 1];
}