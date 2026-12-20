import { Document, Schema, Types, model } from 'mongoose';

export interface ITrafficLog extends Document {
  routeId: Types.ObjectId;
  previousMultiplier: number;
  newMultiplier: number;
  previousBlocked: boolean;
  newBlocked: boolean;
  reason?: string;
  updatedBy: string;
  recalculatedDeliveries: number;
  unreachableDeliveries: number;
  createdAt: Date;
}

const trafficLogSchema = new Schema<ITrafficLog>(
  {
    routeId: { type: Schema.Types.ObjectId, ref: 'Route', required: true, index: true },
    previousMultiplier: { type: Number, required: true },
    newMultiplier: { type: Number, required: true },
    previousBlocked: { type: Boolean, required: true },
    newBlocked: { type: Boolean, required: true },
    reason: { type: String, trim: true, default: '' },
    updatedBy: { type: String, default: 'system' },
    recalculatedDeliveries: { type: Number, default: 0 },
    unreachableDeliveries: { type: Number, default: 0 },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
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

trafficLogSchema.index({ createdAt: -1 });

export const TrafficLogModel = model<ITrafficLog>('TrafficLog', trafficLogSchema);
