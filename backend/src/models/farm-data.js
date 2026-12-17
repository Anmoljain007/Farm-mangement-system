import mongoose from 'mongoose'

const { Schema } = mongoose
const ownerField = { type: Schema.Types.ObjectId, ref: 'User', required: true, immutable: true, index: true }
const farmRef = { type: Schema.Types.ObjectId, ref: 'Farm', required: true }
const fieldRef = { type: Schema.Types.ObjectId, ref: 'Field', required: true }
const archivedAt = { type: Date, default: null }
const timestamps = { timestamps: true, strict: 'throw', versionKey: false }

const farmSchema = new Schema({
  ownerId: ownerField,
  name: { type: String, required: true, trim: true, maxlength: 120 },
  location: { type: String, trim: true, maxlength: 200, default: '' },
  areaAcres: { type: Number, required: true, min: 0 },
  crops: { type: String, trim: true, maxlength: 300, default: '' },
  soil: { type: String, enum: ['Alluvial', 'Clay', 'Sandy', 'Loamy', 'Black cotton', 'Other'], default: 'Other' },
  waterSource: { type: String, enum: ['Borewell', 'Canal', 'Pond', 'Rain-fed', 'Mixed', 'Other'], default: 'Other' },
  farmCode: { type: String, trim: true, maxlength: 40, default: '' },
  status: { type: String, enum: ['Healthy', 'Needs attention', 'Inactive'], default: 'Healthy' },
  archivedAt,
}, timestamps)
farmSchema.index({ ownerId: 1, farmCode: 1 }, { unique: true, partialFilterExpression: { farmCode: { $gt: '' } } })

const fieldSchema = new Schema({
  ownerId: ownerField,
  farmId: farmRef,
  name: { type: String, required: true, trim: true, maxlength: 120 },
  areaAcres: { type: Number, required: true, min: 0 },
  soil: { type: String, enum: ['Alluvial', 'Clay', 'Sandy', 'Loamy', 'Black cotton', 'Other'], default: 'Other' },
  waterSource: { type: String, enum: ['Borewell', 'Canal', 'Pond', 'Rain-fed', 'Mixed', 'Other'], default: 'Other' },
  irrigationMethod: { type: String, enum: ['Drip', 'Sprinkler', 'Flood', 'Rain gun', 'Other'], default: 'Other' },
  status: { type: String, enum: ['Active', 'Fallow', 'Under preparation', 'Needs attention'], default: 'Active' },
  archivedAt,
}, timestamps)
fieldSchema.index({ ownerId: 1, farmId: 1, name: 1 }, { unique: true, partialFilterExpression: { archivedAt: null } })

const cropSchema = new Schema({
  ownerId: ownerField,
  farmId: farmRef,
  fieldId: fieldRef,
  crop: { type: String, required: true, trim: true, maxlength: 100 },
  variety: { type: String, trim: true, maxlength: 100, default: '' },
  areaAcres: { type: Number, required: true, min: 0 },
  sowingDate: { type: Date },
  expectedHarvest: { type: Date },
  seedRate: { type: Number, min: 0 },
  fertilizerPlan: { type: String, trim: true, maxlength: 1000, default: '' },
  stage: { type: String, enum: ['Land preparation', 'Sowing', 'Germination', 'Vegetative', 'Flowering', 'Harvest ready'], default: 'Land preparation' },
  status: { type: String, enum: ['On track', 'Needs attention', 'Completed'], default: 'On track' },
  archivedAt,
}, timestamps)

const cropActivitySchema = new Schema({
  ownerId: ownerField,
  farmId: farmRef,
  cropId: { type: Schema.Types.ObjectId, ref: 'Crop', required: true },
  date: { type: Date, required: true },
  activity: { type: String, required: true, trim: true, maxlength: 120 },
  notes: { type: String, trim: true, maxlength: 1000, default: '' },
}, timestamps)

const irrigationSchema = new Schema({
  ownerId: ownerField,
  farmId: farmRef,
  fieldId: fieldRef,
  method: { type: String, required: true, enum: ['Drip', 'Sprinkler', 'Flood', 'Rain gun', 'Other'] },
  date: { type: Date, required: true },
  durationHours: { type: Number, min: 0, default: 0 },
  plannedWaterLitres: { type: Number, min: 0, default: 0 },
  waterLitres: { type: Number, min: 0, default: 0 },
  source: { type: String, enum: ['Borewell', 'Canal', 'Pond', 'Rainwater', 'Other'], default: 'Other' },
  operator: { type: String, trim: true, maxlength: 120, default: '' },
  notes: { type: String, trim: true, maxlength: 1000, default: '' },
  status: { type: String, enum: ['Scheduled', 'In progress', 'Completed', 'Skipped'], default: 'Scheduled' },
  archivedAt,
}, timestamps)

const harvestSchema = new Schema({
  ownerId: ownerField,
  farmId: farmRef,
  fieldId: fieldRef,
  crop: { type: String, required: true, trim: true, maxlength: 100 },
  quantity: { type: Number, required: true, min: 0 },
  unit: { type: String, required: true, enum: ['kg', 'quintal', 'tonnes', 'bags'] },
  buyer: { type: String, trim: true, maxlength: 160, default: '' },
  grade: { type: String, enum: ['A', 'B', 'C', 'Mixed'], default: 'Mixed' },
  rateMinor: { type: Number, min: 0, validate: Number.isInteger, default: 0 },
  amountMinor: { type: Number, required: true, min: 0, validate: Number.isInteger },
  receivedAmountMinor: { type: Number, min: 0, validate: Number.isInteger, default: 0 },
  currency: { type: String, required: true, match: /^[A-Z]{3}$/, default: 'INR' },
  invoice: { type: String, trim: true, maxlength: 80, default: '' },
  date: { type: Date, required: true },
  paymentStatus: { type: String, enum: ['Pending', 'Partially paid', 'Paid'], default: 'Pending' },
  status: { type: String, enum: ['Planned', 'Harvested', 'Sold', 'Dispatched'], default: 'Planned' },
  archivedAt,
}, timestamps)
harvestSchema.index({ ownerId: 1, invoice: 1 }, { unique: true, partialFilterExpression: { invoice: { $gt: '' } } })

export const Farm = mongoose.models.Farm || mongoose.model('Farm', farmSchema)
export const Field = mongoose.models.Field || mongoose.model('Field', fieldSchema)
export const Crop = mongoose.models.Crop || mongoose.model('Crop', cropSchema)
export const CropActivity = mongoose.models.CropActivity || mongoose.model('CropActivity', cropActivitySchema)
export const IrrigationRecord = mongoose.models.IrrigationRecord || mongoose.model('IrrigationRecord', irrigationSchema)
export const Harvest = mongoose.models.Harvest || mongoose.model('Harvest', harvestSchema)
