const express = require('express');
const { body } = require('express-validator');
const {
  getTransactions,
  getTransactionById,
  createTransaction,
  updateTransaction,
  deleteTransaction,
} = require('../controllers/transactionController');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const { transactionLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

const transactionValidation = [
  body('title').trim().isLength({ min: 1, max: 150 }).withMessage('Title is required (max 150 chars)'),
  body('amount').isFloat({ gt: 0 }).withMessage('Amount must be a number greater than 0'),
  body('type').isIn(['income', 'expense']).withMessage('Type must be income or expense'),
  body('category_id').isInt({ gt: 0 }).withMessage('Valid category is required'),
  body('transaction_date')
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage('Date must be in YYYY-MM-DD format'),
  body('notes').optional().isLength({ max: 500 }).withMessage('Notes cannot exceed 500 characters'),
];

router.use(authenticateToken);
router.use(transactionLimiter);

// Accessible to all authenticated roles (admin, user, read-only)
router.get('/', getTransactions);
router.get('/:id', getTransactionById);

// Restricted to admin and user (read-only gets 403 Forbidden)
router.post('/', authorizeRoles('admin', 'user'), transactionValidation, createTransaction);
router.put('/:id', authorizeRoles('admin', 'user'), transactionValidation, updateTransaction);
router.delete('/:id', authorizeRoles('admin', 'user'), deleteTransaction);

module.exports = router;
