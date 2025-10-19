import express from 'express';
import { body } from 'express-validator';
import { 
  getOvertime, 
  getOvertimeRequest, 
  requestOvertime, 
  updateOvertimeStatus, 
  deleteOvertime, 
  getOvertimeStats 
} from '../controllers/overtimeController.js';
import { verifyToken, adminOrSupervisor } from '../middleware/auth.js';

const router = express.Router();

// Validation rules
const overtimeValidation = [
  body('date').isISO8601().withMessage('Valid date is required'),
  body('startTime').isISO8601().withMessage('Valid start time is required'),
  body('endTime').isISO8601().withMessage('Valid end time is required'),
  body('reason').notEmpty().withMessage('Reason is required')
];

// Routes
router.get('/stats', verifyToken, getOvertimeStats);
router.get('/', verifyToken, getOvertime);
router.get('/:id', verifyToken, getOvertimeRequest);
router.post('/', verifyToken, overtimeValidation, requestOvertime);
router.put('/:id', verifyToken, adminOrSupervisor, updateOvertimeStatus);
router.delete('/:id', verifyToken, deleteOvertime);

export default router;