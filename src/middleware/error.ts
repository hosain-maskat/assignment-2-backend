import { Request, Response, NextFunction } from 'express';
import { sendError } from '../utils/response';
import { StatusCodes } from 'http-status-codes';

export const errorHandler = (err: any, req: Request, res: Response, next: NextFunction) => {
  console.error(err);
  sendError(res, StatusCodes.INTERNAL_SERVER_ERROR, 'Internal Server Error', err.message || 'Something went wrong');
};
