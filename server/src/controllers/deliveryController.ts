import { Request, Response } from 'express';
import { DeliveryPriority, DeliveryStatus } from '../models/Delivery';
import { deliveryService } from '../services/deliveryService';
import { asyncHandler } from '../utils/asyncHandler';

export const createDelivery = asyncHandler(async (req: Request, res: Response) => {
  const delivery = await deliveryService.createDelivery(req.body);
  res.status(201).json({ success: true, data: delivery });
});

export const listDeliveries = asyncHandler(async (req: Request, res: Response) => {
  const { status, priority, search, page, limit } = req.query;
  const result = await deliveryService.listDeliveries(
    {
      status: typeof status === 'string' ? (status as DeliveryStatus) : undefined,
      priority: typeof priority === 'string' ? (priority as DeliveryPriority) : undefined,
      search: typeof search === 'string' ? search : undefined,
    },
    page,
    limit
  );
  res.status(200).json({ success: true, data: result.items, meta: result.meta });
});

export const getDelivery = asyncHandler(async (req: Request, res: Response) => {
  const delivery = await deliveryService.getDeliveryById(req.params.id);
  res.status(200).json({ success: true, data: delivery });
});

export const updateDeliveryStatus = asyncHandler(async (req: Request, res: Response) => {
  const delivery = await deliveryService.updateStatus(req.params.id, req.body.status);
  res.status(200).json({ success: true, data: delivery });
});

export const updateDelivery = asyncHandler(async (req: Request, res: Response) => {
  const delivery = await deliveryService.updateDelivery(req.params.id, req.body);
  res.status(200).json({ success: true, data: delivery });
});

export const deleteDelivery = asyncHandler(async (req: Request, res: Response) => {
  const delivery = await deliveryService.deleteDelivery(req.params.id);
  res.status(200).json({ success: true, data: delivery });
});
