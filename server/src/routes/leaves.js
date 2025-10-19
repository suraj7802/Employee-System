import express from 'express';
import { body } from 'express-validator';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { 
  getLeaves, 
  getLeave, 
  applyLeave, 
  updateLeaveStatus, 
  deleteLeave, 
  getLeaveBalance, 
  getLeaveStats 
} from '../controllers/leaveController.js';
import { verifyToken, adminOrSupervisor } from '../middleware/auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

// File upload configuration
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, path.join(__dirname, '../../uploads/leaves'));
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + '-' + Math.round(Math.random() * 1E9) + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: function (req, file, cb) {
    const allowedTypes = /jpeg|jpg|png|pdf|doc|docx/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Invalid file type'));
    }
  }
});

// Validation rules
const leaveValidation = [
  body('leaveType').isIn(['sick', 'casual', 'annual', 'maternity', 'paternity', 'emergency']).withMessage('Invalid leave type'),
  body('startDate').isISO8601().withMessage('Valid start date is required'),
  body('endDate').isISO8601().withMessage('Valid end date is required'),
  body('reason').notEmpty().withMessage('Reason is required')
];

// Routes
router.get('/balance', verifyToken, getLeaveBalance);
router.get('/stats', verifyToken, getLeaveStats);
router.get('/', verifyToken, getLeaves);
router.get('/:id', verifyToken, getLeave);
router.post('/', verifyToken, upload.array('documents', 3), leaveValidation, applyLeave);
router.put('/:id', verifyToken, adminOrSupervisor, updateLeaveStatus);
router.delete('/:id', verifyToken, deleteLeave);

export default router;