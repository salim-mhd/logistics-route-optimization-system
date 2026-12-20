import { Request, Response } from 'express';
import { userService } from '../services/userService';
import { asyncHandler } from '../utils/asyncHandler';

export const listUsers = asyncHandler(async (req: Request, res: Response) => {
  const { search, page, limit } = req.query;
  const result = await userService.listUsers(
    typeof search === 'string' ? search : undefined,
    page,
    limit
  );
  res.status(200).json({ success: true, data: result.items, meta: result.meta });
});

export const createUser = asyncHandler(async (req: Request, res: Response) => {
  const user = await userService.createUser(req.body);
  res.status(201).json({ success: true, data: user });
});

export const updateUser = asyncHandler(async (req: Request, res: Response) => {
  const user = await userService.updateUser(req.params.id, req.body, req.user!.sub);
  res.status(200).json({ success: true, data: user });
});

export const deleteUser = asyncHandler(async (req: Request, res: Response) => {
  const user = await userService.deleteUser(req.params.id, req.user!.sub);
  res.status(200).json({ success: true, data: user });
});
