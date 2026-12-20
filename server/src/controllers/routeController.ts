import { Request, Response } from 'express';
import { routeService } from '../services/routeService';
import { asyncHandler } from '../utils/asyncHandler';

export const createRoute = asyncHandler(async (req: Request, res: Response) => {
  const actor = req.user?.name || req.user?.email || 'System';
  const route = await routeService.createRoute(req.body, actor);
  res.status(201).json({ success: true, data: route });
});

export const listRoutes = asyncHandler(async (req: Request, res: Response) => {
  const { sourceHub, destinationHub, isBlocked, isActive, minTrafficMultiplier, page, limit, all } =
    req.query;

  if (all === 'true') {
    const items = await routeService.getAllRoutesForGraph();
    res.status(200).json({ success: true, data: items });
    return;
  }

  const result = await routeService.listRoutes(
    {
      sourceHub: typeof sourceHub === 'string' ? sourceHub : undefined,
      destinationHub: typeof destinationHub === 'string' ? destinationHub : undefined,
      isBlocked: isBlocked === 'true' ? true : isBlocked === 'false' ? false : undefined,
      isActive: isActive === 'true' ? true : isActive === 'false' ? false : undefined,
      minTrafficMultiplier:
        typeof minTrafficMultiplier === 'string' ? Number(minTrafficMultiplier) : undefined,
    },
    page,
    limit
  );

  res.status(200).json({ success: true, data: result.items, meta: result.meta });
});

export const getRoute = asyncHandler(async (req: Request, res: Response) => {
  const route = await routeService.getRouteById(req.params.id);
  res.status(200).json({ success: true, data: route });
});

export const updateRoute = asyncHandler(async (req: Request, res: Response) => {
  const actor = req.user?.name || req.user?.email || 'System';
  const route = await routeService.updateRoute(req.params.id, req.body, actor);
  res.status(200).json({ success: true, data: route });
});

export const deleteRoute = asyncHandler(async (req: Request, res: Response) => {
  const actor = req.user?.name || req.user?.email || 'System';
  const route = await routeService.deleteRoute(req.params.id, actor);
  res.status(200).json({ success: true, data: route });
});
