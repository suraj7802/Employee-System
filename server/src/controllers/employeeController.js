import { validationResult } from 'express-validator';
import User from '../models/User.js';

// @desc    Get all employees
// @route   GET /api/employees
// @access  Private (Admin/Supervisor)
export const getEmployees = async (req, res) => {
  try {
    const { page = 1, limit = 10, search, department, role, status } = req.query;

    // Build filter object
    let filter = {};
    
    if (search) {
      filter.$or = [
        { 'profile.firstName': { $regex: search, $options: 'i' } },
        { 'profile.lastName': { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { employeeId: { $regex: search, $options: 'i' } }
      ];
    }

    if (department) filter.department = department;
    if (role) filter.role = role;
    if (status) filter.isActive = status === 'active';

    // If supervisor, only show their subordinates
    if (req.user.role === 'supervisor') {
      filter.supervisor = req.user.id;
    }

    const employees = await User.find(filter)
      .select('-password')
      .populate('supervisor', 'profile.firstName profile.lastName employeeId')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await User.countDocuments(filter);

    res.json({
      employees,
      pagination: {
        current: parseInt(page),
        total: Math.ceil(total / limit),
        count: total
      }
    });
  } catch (error) {
    console.error('Get employees error:', error);
    res.status(500).json({ message: 'Server error while fetching employees' });
  }
};

// @desc    Get employee by ID
// @route   GET /api/employees/:id
// @access  Private
export const getEmployee = async (req, res) => {
  try {
    const employee = await User.findById(req.params.id)
      .select('-password')
      .populate('supervisor', 'profile.firstName profile.lastName employeeId');

    if (!employee) {
      return res.status(404).json({ message: 'Employee not found' });
    }

    // Check permissions
    if (req.user.role === 'employee' && req.user.id !== req.params.id) {
      return res.status(403).json({ message: 'Access denied' });
    }

    if (req.user.role === 'supervisor' && employee.supervisor?.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }

    res.json({ employee });
  } catch (error) {
    console.error('Get employee error:', error);
    res.status(500).json({ message: 'Server error while fetching employee' });
  }
};

// @desc    Create new employee
// @route   POST /api/employees
// @access  Private (Admin only)
export const createEmployee = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { employeeId, email, password, role, profile, department, designation, salary, supervisor } = req.body;

    // Check if employee already exists
    const existingEmployee = await User.findOne({ 
      $or: [{ email }, { employeeId }] 
    });

    if (existingEmployee) {
      return res.status(400).json({ message: 'Employee with this email or ID already exists' });
    }

    const employee = new User({
      employeeId,
      email,
      password,
      role: role || 'employee',
      profile,
      department,
      designation,
      salary,
      supervisor
    });

    await employee.save();
    
    const savedEmployee = await User.findById(employee._id)
      .select('-password')
      .populate('supervisor', 'profile.firstName profile.lastName employeeId');

    res.status(201).json({
      message: 'Employee created successfully',
      employee: savedEmployee
    });
  } catch (error) {
    console.error('Create employee error:', error);
    res.status(500).json({ message: 'Server error while creating employee' });
  }
};

// @desc    Update employee
// @route   PUT /api/employees/:id
// @access  Private (Admin only)
export const updateEmployee = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { role, profile, department, designation, salary, supervisor, isActive } = req.body;

    const employee = await User.findByIdAndUpdate(
      req.params.id,
      { role, profile, department, designation, salary, supervisor, isActive },
      { new: true, runValidators: true }
    ).select('-password').populate('supervisor', 'profile.firstName profile.lastName employeeId');

    if (!employee) {
      return res.status(404).json({ message: 'Employee not found' });
    }

    res.json({
      message: 'Employee updated successfully',
      employee
    });
  } catch (error) {
    console.error('Update employee error:', error);
    res.status(500).json({ message: 'Server error while updating employee' });
  }
};

// @desc    Delete employee
// @route   DELETE /api/employees/:id
// @access  Private (Admin only)
export const deleteEmployee = async (req, res) => {
  try {
    const employee = await User.findById(req.params.id);

    if (!employee) {
      return res.status(404).json({ message: 'Employee not found' });
    }

    // Soft delete - deactivate instead of removing
    employee.isActive = false;
    await employee.save();

    res.json({ message: 'Employee deactivated successfully' });
  } catch (error) {
    console.error('Delete employee error:', error);
    res.status(500).json({ message: 'Server error while deleting employee' });
  }
};

// @desc    Get employee statistics
// @route   GET /api/employees/stats
// @access  Private (Admin/Supervisor)
export const getEmployeeStats = async (req, res) => {
  try {
    let filter = {};
    
    // If supervisor, only count their subordinates
    if (req.user.role === 'supervisor') {
      filter.supervisor = req.user.id;
    }

    const totalEmployees = await User.countDocuments({ ...filter, isActive: true });
    const inactiveEmployees = await User.countDocuments({ ...filter, isActive: false });
    
    const departmentStats = await User.aggregate([
      { $match: { ...filter, isActive: true } },
      { $group: { _id: '$department', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    const roleStats = await User.aggregate([
      { $match: { ...filter, isActive: true } },
      { $group: { _id: '$role', count: { $sum: 1 } } }
    ]);

    res.json({
      totalEmployees,
      inactiveEmployees,
      departmentStats,
      roleStats
    });
  } catch (error) {
    console.error('Get employee stats error:', error);
    res.status(500).json({ message: 'Server error while fetching employee statistics' });
  }
};