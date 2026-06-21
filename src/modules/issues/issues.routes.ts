import { Router } from 'express';
import { createIssue, getIssues, getIssueById, updateIssue, deleteIssue } from './issues.controller';
import { authenticate, authorize } from '../../middleware/auth';

const router = Router();

router.post('/', authenticate, authorize(['contributor', 'maintainer']), createIssue);
router.get('/', getIssues);
router.get('/:id', getIssueById);
router.patch('/:id', authenticate, authorize(['contributor', 'maintainer']), updateIssue);
router.delete('/:id', authenticate, authorize(['maintainer']), deleteIssue);

export default router;
