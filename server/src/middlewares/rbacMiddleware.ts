import { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/AppError';
import { UserRole } from '../utils/jwt';

export function authorize(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(AppError.unauthorized('Authentication required'));
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(
        AppError.forbidden(
          `Role '${req.user.role}' is not authorized. Required: ${allowedRoles.join(', ')}`
        )
      );
      return;
    }
    next();
  };
}
