import { Document, Schema, Types, model } from 'mongoose';

export type DeliveryStatus = 'PENDING' | 'IN_TRANSIT' | 'REROUTED' | 'DELIVERED' | 'CANCELLED';
export type DeliveryPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';

export interface IDelivery extends Document {
  trackingCode: string;
  sourceHub: Types.ObjectId;
  destinationHub: Types.ObjectId;
  status: DeliveryStatus;
  priority: DeliveryPriority;
  routePath: Types.ObjectId[];
  routeIds: Types.ObjectId[];
  totalCost: number;
  totalDistance: number;
  totalTravelTime: number;
  totalFuelCost: number;
  unreachable: boolean;
  recalculationCount: number;
  lastRecalculatedAt?: Date;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const deliverySchema = new Schema<IDelivery>(
  {
    trackingCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    sourceHub: {
      type: Schema.Types.ObjectId,
      ref: 'Hub',
      required: true,
    },
    destinationHub: {
      type: Schema.Types.ObjectId,
      ref: 'Hub',
      required: true,
    },
    status: {
      type: String,
      enum: ['PENDING', 'IN_TRANSIT', 'REROUTED', 'DELIVERED', 'CANCELLED'],
      default: 'PENDING',
    },
    priority: {
      type: String,
      enum: ['LOW', 'NORMAL', 'HIGH', 'URGENT'],
      default: 'NORMAL',
    },
    routePath: [{ type: Schema.Types.ObjectId, ref: 'Hub' }],
    routeIds: [{ type: Schema.Types.ObjectId, ref: 'Route' }],
    totalCost: { type: Number, default: 0, min: 0 },
    totalDistance: { type: Number, default: 0, min: 0 },
    totalTravelTime: { type: Number, default: 0, min: 0 },
    totalFuelCost: { type: Number, default: 0, min: 0 },
    unreachable: { type: Boolean, default: false },
    recalculationCount: { type: Number, default: 0, min: 0 },
    lastRecalculatedAt: { type: Date },
    notes: { type: String, trim: true, maxlength: 500, default: '' },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: Record<string, unknown>) => {
        ret.id = String(ret._id);
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Supports fast lookups of deliveries requiring dynamic traffic recalculation
deliverySchema.index({ status: 1, priority: 1, createdAt: -1 });
deliverySchema.index({ routeIds: 1, status: 1 });
deliverySchema.index({ sourceHub: 1, destinationHub: 1 });

export const DeliveryModel = model<IDelivery>('Delivery', deliverySchema);
