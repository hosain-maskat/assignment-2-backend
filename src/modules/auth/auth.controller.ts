import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { StatusCodes } from 'http-status-codes';
import pool from '../../config/db';
import { sendSuccess, sendError } from '../../utils/response';

export const signup = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { name, email, password, role = 'contributor' } = req.body;

    if (!name || !email || !password) {
      sendError(res, StatusCodes.BAD_REQUEST, 'Name, email, and password are required');
      return;
    }

    if (role !== 'contributor' && role !== 'maintainer') {
      sendError(res, StatusCodes.BAD_REQUEST, 'Role must be either contributor or maintainer');
      return;
    }

    // Check if email exists
    const existingUser = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    if (existingUser.rows.length > 0) {
      sendError(res, StatusCodes.BAD_REQUEST, 'Email already exists');
      return;
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const result = await pool.query(
      'INSERT INTO users (name, email, password, role) VALUES ($1, $2, $3, $4) RETURNING id, name, email, role, created_at, updated_at',
      [name, email, hashedPassword, role]
    );

    sendSuccess(res, StatusCodes.CREATED, 'User registered successfully', result.rows[0]);
  } catch (error) {
    next(error);
  }
};

export const login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      sendError(res, StatusCodes.BAD_REQUEST, 'Email and password are required');
      return;
    }

    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    if (result.rows.length === 0) {
      sendError(res, StatusCodes.UNAUTHORIZED, 'Invalid credentials');
      return;
    }

    const user = result.rows[0];
    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      sendError(res, StatusCodes.UNAUTHORIZED, 'Invalid credentials');
      return;
    }

    const payload = {
      id: user.id,
      name: user.name,
      role: user.role,
    };

    const token = jwt.sign(payload, process.env.JWT_SECRET || 'secret', { expiresIn: '1d' });

    delete user.password; // Remove password from response

    sendSuccess(res, StatusCodes.OK, 'Login successful', {
      token,
      user,
    });
  } catch (error) {
    next(error);
  }
};
