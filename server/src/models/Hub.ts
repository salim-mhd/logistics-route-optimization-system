import { Document, Schema, model } from 'mongoose';

export interface IHub extends Document {
  code: string;
  name: string;
  city: string;
  state?: string;
  country: string;
  coordinates: {
    lat: number;
    lng: number;
  };
  capacity: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const hubSchema = new Schema<IHub>(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      minlength: 2,
      maxlength: 12,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    city: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    state: {
      type: String,
      trim: true,
      default: '',
    },
    country: {
      type: String,
      trim: true,
      default: 'USA',
    },
    coordinates: {
      lat: { type: Number, required: true, min: -90, max: 90 },
      lng: { type: Number, required: true, min: -180, max: 180 },
    },
    capacity: {
      type: Number,
      default: 500,
      min: 1,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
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

hubSchema.index({ city: 1, isActive: 1 });
hubSchema.index({ 'coordinates.lat': 1, 'coordinates.lng': 1 });

export const HubModel = model<IHub>('Hub', hubSchema);
