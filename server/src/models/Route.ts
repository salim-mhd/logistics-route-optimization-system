import { Document, Schema, Types, model } from 'mongoose';
import { calculateEffectiveCost, calculateEffectiveTravelTime } from '../utils/costFormula';

export interface IRoute extends Document {
  sourceHub: Types.ObjectId;
  destinationHub: Types.ObjectId;
  distance: number; // kilometers
  travelTime: number; // minutes (baseline)
  fuelCost: number; // currency units
  trafficMultiplier: number; // 1.0 = normal, >1.0 = congestion
  isBlocked: boolean;
  reason?: string;
  isActive: boolean;
  lastUpdatedBy?: string;
  createdAt: Date;
  updatedAt: Date;
  effectiveTravelTime?: number;
  effectiveCost?: number;
  baseCost?: number;
}

const routeSchema = new Schema<IRoute>(
  {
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
    distance: {
      type: Number,
      required: true,
      min: 0.1,
    },
    travelTime: {
      type: Number,
      required: true,
      min: 0.1,
    },
    fuelCost: {
      type: Number,
      required: true,
      min: 0,
    },
    trafficMultiplier: {
      type: Number,
      required: true,
      default: 1.0,
      min: 0.5,
      max: 10.0,
    },
    isBlocked: {
      type: Boolean,
      default: false,
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 250,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastUpdatedBy: {
      type: String,
      default: 'system',
    },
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

routeSchema.virtual('effectiveTravelTime').get(function (this: IRoute) {
  return calculateEffectiveTravelTime(this.travelTime, this.trafficMultiplier);
});

routeSchema.virtual('baseCost').get(function (this: IRoute) {
  return calculateEffectiveCost(
    { distance: this.distance, travelTime: this.travelTime, fuelCost: this.fuelCost },
    false
  );
});

routeSchema.virtual('effectiveCost').get(function (this: IRoute) {
  return calculateEffectiveCost(
    {
      distance: this.distance,
      travelTime: this.travelTime,
      fuelCost: this.fuelCost,
      trafficMultiplier: this.trafficMultiplier,
    },
    true
  );
});

// Prevent duplicate directed edge between the same pair of hubs
routeSchema.index({ sourceHub: 1, destinationHub: 1 }, { unique: true });
// Fast adjacency traversal ignoring blocked/inactive routes
routeSchema.index({ sourceHub: 1, isBlocked: 1, isActive: 1 });
routeSchema.index({ destinationHub: 1, isBlocked: 1, isActive: 1 });
// Fast Top-K fastest route scans
routeSchema.index({ isBlocked: 1, isActive: 1, travelTime: 1, trafficMultiplier: 1 });
routeSchema.index({ updatedAt: -1 });

export const RouteModel = model<IRoute>('Route', routeSchema);
