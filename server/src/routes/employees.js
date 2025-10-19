import express from 'express';
import { body } from 'express-validator';
import { 
  getEmployees, 
  getEmployee, 
  createEmployee, 
  updateEmployee, 
  deleteEmployee, 
  getEmployeeStats 
} from '../controllers/employeeController.js';
import { verifyToken, adminOnly, adminOrSupervisor } from '../middleware/auth.js';

const router = express.Router();

// Validation rules
const employeeValidation = [
  body('employeeId').notEmpty().withMessage('Employee ID is required'),
  body('email').isEmail().withMessage('Valid email is required'),
  body('profile.firstName').notEmpty().withMessage('First name is required'),
  body('profile.lastName').notEmpty().withMessage('Last name is required'),
  body('department').notEmpty().withMessage('Department is required'),
  body('designation').notEmpty().withMessage('Designation is required'),
  body('salary.basic').isNumeric().withMessage('Basic salary must be a number')
];

const updateEmployeeValidation = [
  body('profile.firstName').notEmpty().withMessage('First name is required'),
  body('profile.lastName').notEmpty().withMessage('Last name is required'),
  body('department').notEmpty().withMessage('Department is required'),
  body('designation').notEmpty().withMessage('Designation is required'),
  body('salary.basic').isNumeric().withMessage('Basic salary must be a number')
];

// Routes
router.get('/stats', verifyToken, adminOrSupervisor, getEmployeeStats);
router.get('/', verifyToken, adminOrSupervisor, getEmployees);
router.get('/:id', verifyToken, getEmployee);
router.post('/', verifyToken, adminOnly, employeeValidation, createEmployee);
router.put('/:id', verifyToken, adminOnly, updateEmployeeValidation, updateEmployee);
router.delete('/:id', verifyToken, adminOnly, deleteEmployee);

export default router;