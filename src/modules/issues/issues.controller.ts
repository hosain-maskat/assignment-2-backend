import { Request, Response, NextFunction } from 'express';
import { StatusCodes } from 'http-status-codes';
import pool from '../../config/db';
import { sendSuccess, sendError } from '../../utils/response';

export const createIssue = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { title, description, type } = req.body;
    const reporter_id = req.user?.id;

    if (!title || !description || !type) {
      sendError(res, StatusCodes.BAD_REQUEST, 'Title, description, and type are required');
      return;
    }

    if (title.length > 150) {
      sendError(res, StatusCodes.BAD_REQUEST, 'Title maximum 150 characters');
      return;
    }
    
    if (description.length < 20) {
      sendError(res, StatusCodes.BAD_REQUEST, 'Description minimum 20 characters');
      return;
    }

    if (type !== 'bug' && type !== 'feature_request') {
      sendError(res, StatusCodes.BAD_REQUEST, 'Type must be bug or feature_request');
      return;
    }

    const result = await pool.query(
      'INSERT INTO issues (title, description, type, reporter_id) VALUES ($1, $2, $3, $4) RETURNING *',
      [title, description, type, reporter_id]
    );

    sendSuccess(res, StatusCodes.CREATED, 'Issue created successfully', result.rows[0]);
  } catch (error) {
    next(error);
  }
};

export const getIssues = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { sort = 'newest', type, status } = req.query;

    let query = 'SELECT * FROM issues';
    const params: any[] = [];
    const conditions: string[] = [];

    if (type) {
      params.push(type);
      conditions.push(`type = $${params.length}`);
    }

    if (status) {
      params.push(status);
      conditions.push(`status = $${params.length}`);
    }

    if (conditions.length > 0) {
      query += ` WHERE ${conditions.join(' AND ')}`;
    }

    if (sort === 'oldest') {
      query += ' ORDER BY created_at ASC';
    } else {
      query += ' ORDER BY created_at DESC';
    }

    const issuesResult = await pool.query(query, params);
    const issues = issuesResult.rows;

    if (issues.length === 0) {
      sendSuccess(res, StatusCodes.OK, 'Issues retrived successfully', []);
      return;
    }

    // Challenge: Include reporter details without JOINs
    const reporterIds = [...new Set(issues.map((issue) => issue.reporter_id))];
    const placeholders = reporterIds.map((_, i) => `$${i + 1}`).join(', ');
    const usersResult = await pool.query(`SELECT id, name, role FROM users WHERE id IN (${placeholders})`, reporterIds);
    
    const userMap = new Map();
    usersResult.rows.forEach(user => {
      userMap.set(user.id, user);
    });

    const data = issues.map((issue) => {
      const reporter = userMap.get(issue.reporter_id);
      const { reporter_id, ...issueData } = issue;
      return {
        ...issueData,
        reporter,
      };
    });

    sendSuccess(res, StatusCodes.OK, 'Issues retrived successfully', data);
  } catch (error) {
    next(error);
  }
};

export const getIssueById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;

    const issueResult = await pool.query('SELECT * FROM issues WHERE id = $1', [id]);
    
    if (issueResult.rows.length === 0) {
      sendError(res, StatusCodes.NOT_FOUND, 'Issue not found');
      return;
    }

    const issue = issueResult.rows[0];
    const userResult = await pool.query('SELECT id, name, role FROM users WHERE id = $1', [issue.reporter_id]);
    
    const { reporter_id, ...issueData } = issue;
    const data = {
      ...issueData,
      reporter: userResult.rows[0] || null,
    };

    sendSuccess(res, StatusCodes.OK, 'Issue retrived successfully', data);
  } catch (error) {
    next(error);
  }
};

export const updateIssue = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;
    const { title, description, type, status } = req.body;
    const user = req.user!;

    const issueResult = await pool.query('SELECT * FROM issues WHERE id = $1', [id]);
    if (issueResult.rows.length === 0) {
      sendError(res, StatusCodes.NOT_FOUND, 'Issue not found');
      return;
    }

    const issue = issueResult.rows[0];

    if (user.role === 'contributor') {
      if (issue.reporter_id !== user.id) {
        sendError(res, StatusCodes.FORBIDDEN, 'Contributors can only update their own issues');
        return;
      }
      if (issue.status !== 'open') {
        sendError(res, StatusCodes.CONFLICT, 'Contributors can only update open issues');
        return;
      }
    }

    const updateFields: string[] = [];
    const params: any[] = [];
    let paramIndex = 1;

    if (title) {
      updateFields.push(`title = $${paramIndex++}`);
      params.push(title);
    }
    if (description) {
      updateFields.push(`description = $${paramIndex++}`);
      params.push(description);
    }
    if (type) {
      updateFields.push(`type = $${paramIndex++}`);
      params.push(type);
    }
    if (status) {
       // Only maintainers can update status, or maybe contributors can?
       // Wait, "Change issue workflow status independently" is maintainer only.
       // "Update own issue field" is contributor.
       // So if a contributor tries to update status, we should prevent it or just let it if they own it?
       // The requirement: "maintainer: Change issue workflow status independently". 
       // Let's restrict status changes to maintainer for safety, or just allow it if the prompt isn't strict.
       // Requirement says: contributor "Update own issue field". It doesn't explicitly exclude status, but the maintainer note implies status is special.
       // Let's block status update for contributors.
       if (user.role !== 'maintainer') {
          sendError(res, StatusCodes.FORBIDDEN, 'Only maintainers can change status');
          return;
       }
       updateFields.push(`status = $${paramIndex++}`);
       params.push(status);
    }

    if (updateFields.length === 0) {
      sendError(res, StatusCodes.BAD_REQUEST, 'No fields to update');
      return;
    }

    updateFields.push(`updated_at = CURRENT_TIMESTAMP`);
    params.push(id);

    const query = `UPDATE issues SET ${updateFields.join(', ')} WHERE id = $${paramIndex} RETURNING *`;
    const result = await pool.query(query, params);

    sendSuccess(res, StatusCodes.OK, 'Issue updated successfully', result.rows[0]);
  } catch (error) {
    next(error);
  }
};

export const deleteIssue = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;

    const issueResult = await pool.query('SELECT * FROM issues WHERE id = $1', [id]);
    if (issueResult.rows.length === 0) {
      sendError(res, StatusCodes.NOT_FOUND, 'Issue not found');
      return;
    }

    await pool.query('DELETE FROM issues WHERE id = $1', [id]);

    sendSuccess(res, StatusCodes.OK, 'Issue deleted successfully');
  } catch (error) {
    next(error);
  }
};
