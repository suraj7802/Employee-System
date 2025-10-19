import express from 'express';
import { body } from 'express-validator';
import { 
  clockIn, 
  clockOut, 
  getAttendance, 
  getTodayAttendance, 
  updateAttendance, 
  getAttendanceStats 
} from '../controllers/attendanceController.js';
import { verifyToken, adminOrSupervisor } from '../middleware/auth.js';

const router = express.Router();

// Validation rules
const updateAttendanceValidation = [
  body('clockIn').optional().isISO8601().withMessage('Valid clock in time is required'),
  body('clockOut').optional().isISO8601().withMessage('Valid clock out time is required'),
  body('breakTime').optional().isNumeric().withMessage('Break time must be a number'),
  body('status').optional().isIn(['present', 'absent', 'late', 'half-day']).withMessage('Invalid status')
];

// Routes
router.post('/clock-in', verifyToken, clockIn);
router.put('/clock-out', verifyToken, clockOut);
router.get('/today', verifyToken, getTodayAttendance);
router.get('/stats', verifyToken, getAttendanceStats);
router.get('/', verifyToken, getAttendance);
router.put('/:id', verifyToken, adminOrSupervisor, updateAttendanceValidation, updateAttendance);

export default router;