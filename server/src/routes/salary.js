import express from 'express';
import { body } from 'express-validator';
import { 
  getSalaries, 
  getSalary, 
  generateSalary, 
  updateSalary, 
  deleteSalary, 
  getSalarySlip, 
  getSalaryStats 
} from '../controllers/salaryController.js';
import { verifyToken, adminOrSupervisor } from '../middleware/auth.js';

const router = express.Router();

// Validation rules
const salaryValidation = [
  body('employee').isMongoId().withMessage('Valid employee ID is required'),
  body('month').isInt({ min: 1, max: 12 }).withMessage('Valid month is required'),
  body('year').isInt({ min: 2020 }).withMessage('Valid year is required'),
  body('basicSalary').isNumeric().withMessage('Basic salary must be a number'),
  body('attendance.totalWorkingDays').isInt({ min: 1 }).withMessage('Total working days must be a positive number'),
  body('attendance.presentDays').isInt({ min: 0 }).withMessage('Present days must be a non-negative number')
];

// Routes
router.get('/stats', verifyToken, adminOrSupervisor, getSalaryStats);
router.get('/', verifyToken, getSalaries);
router.get('/:id', verifyToken, getSalary);
router.get('/:id/slip', verifyToken, getSalarySlip);
router.post('/', verifyToken, adminOrSupervisor, salaryValidation, generateSalary);
router.put('/:id', verifyToken, adminOrSupervisor, salaryValidation, updateSalary);
router.delete('/:id', verifyToken, adminOrSupervisor, deleteSalary);

export default router;