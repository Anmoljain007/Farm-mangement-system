import { Router } from 'express'
import { z } from 'zod'
import { AppError } from '../errors/app-error.js'
import { createAuthenticationMiddleware } from '../middleware/authentication.js'
import { Crop, CropActivity, Farm, Field, Harvest, IrrigationRecord } from '../models/farm-data.js'

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Expected a valid record ID.')
const requiredDate = z.iso.date().transform(value => new Date(`${value}T00:00:00.000Z`))
const optionalDate = requiredDate.optional()
const number = z.number().finite().min(0)
const moneyMinor = z.number().int().min(0)
const farmFields = {
  name: z.string().trim().min(1).max(120),
  location: z.string().trim().max(200).optional(),
  areaAcres: number,
  crops: z.string().trim().max(300).optional(),
  soil: z.enum(['Alluvial', 'Clay', 'Sandy', 'Loamy', 'Black cotton', 'Other']).optional(),
  waterSource: z.enum(['Borewell', 'Canal', 'Pond', 'Rain-fed', 'Mixed', 'Other']).optional(),
  farmCode: z.string().trim().max(40).optional(),
  status: z.enum(['Healthy', 'Needs attention', 'Inactive']).optional(),
}
const fieldFields = {
  farmId: objectId,
  name: z.string().trim().min(1).max(120),
  areaAcres: number,
  soil: z.enum(['Alluvial', 'Clay', 'Sandy', 'Loamy', 'Black cotton', 'Other']).optional(),
  waterSource: z.enum(['Borewell', 'Canal', 'Pond', 'Rain-fed', 'Mixed', 'Other']).optional(),
  irrigationMethod: z.enum(['Drip', 'Sprinkler', 'Flood', 'Rain gun', 'Other']).optional(),
  status: z.enum(['Active', 'Fallow', 'Under preparation', 'Needs attention']).optional(),
}
const cropFields = {
  farmId: objectId,
  fieldId: objectId,
  crop: z.string().trim().min(1).max(100),
  variety: z.string().trim().max(100).optional(),
  areaAcres: number,
  sowingDate: optionalDate,
  expectedHarvest: optionalDate,
  seedRate: number.optional(),
  fertilizerPlan: z.string().trim().max(1000).optional(),
  stage: z.enum(['Land preparation', 'Sowing', 'Germination', 'Vegetative', 'Flowering', 'Harvest ready']).optional(),
  status: z.enum(['On track', 'Needs attention', 'Completed']).optional(),
}
const activityFields = {
  farmId: objectId,
  cropId: objectId,
  date: requiredDate,
  activity: z.string().trim().min(1).max(120),
  notes: z.string().trim().max(1000).optional(),
}
const irrigationFields = {
  farmId: objectId,
  fieldId: objectId,
  method: z.enum(['Drip', 'Sprinkler', 'Flood', 'Rain gun', 'Other']),
  date: requiredDate,
  durationHours: number.optional(),
  plannedWaterLitres: number.optional(),
  waterLitres: number.optional(),
  source: z.enum(['Borewell', 'Canal', 'Pond', 'Rainwater', 'Other']).optional(),
  operator: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(1000).optional(),
  status: z.enum(['Scheduled', 'In progress', 'Completed', 'Skipped']).optional(),
}
const harvestFields = {
  farmId: objectId,
  fieldId: objectId,
  crop: z.string().trim().min(1).max(100),
  quantity: number,
  unit: z.enum(['kg', 'quintal', 'tonnes', 'bags']),
  buyer: z.string().trim().max(160).optional(),
  grade: z.enum(['A', 'B', 'C', 'Mixed']).optional(),
  rateMinor: moneyMinor.optional(),
  amountMinor: moneyMinor,
  receivedAmountMinor: moneyMinor.optional(),
  currency: z.string().regex(/^[A-Z]{3}$/).optional(),
  invoice: z.string().trim().max(80).optional(),
  date: requiredDate,
  paymentStatus: z.enum(['Pending', 'Partially paid', 'Paid']).optional(),
  status: z.enum(['Planned', 'Harvested', 'Sold', 'Dispatched']).optional(),
}

const resourceDefinitions = {
  farms: { model: Farm, fields: farmFields },
  fields: { model: Field, fields: fieldFields, links: ['farmId'] },
  crops: { model: Crop, fields: cropFields, links: ['farmId', 'fieldId'] },
  'crop-activities': { model: CropActivity, fields: activityFields, links: ['farmId', 'cropId'] },
  irrigation: { model: IrrigationRecord, fields: irrigationFields, links: ['farmId', 'fieldId'] },
  harvest: { model: Harvest, fields: harvestFields, links: ['farmId', 'fieldId'] },
}

function parse(schema, value) {
  const result = schema.safeParse(value)
  if (!result.success) {
    throw new AppError(400, 'VALIDATION_ERROR', 'The submitted data is invalid.', result.error.issues.map(issue => ({
      field: issue.path.join('.'),
      message: issue.message,
    })))
  }
  return result.data
}

function serialize(document) {
  const record = document.toObject({ depopulate: true })
  const output = { id: String(record._id) }
  delete record._id
  for (const [key, value] of Object.entries(record)) {
    output[key] = value instanceof Date ? value.toISOString().slice(0, 10) : value
  }
  return output
}

async function validateLinks(ownerId, resource, values) {
  if (!resource.links) return
  const farmId = values.farmId
  if (farmId) {
    const farm = await Farm.findOne({ _id: farmId, ownerId, archivedAt: null }).select('_id')
    if (!farm) throw new AppError(400, 'INVALID_RELATIONSHIP', 'The selected farm does not exist or is archived.')
  }
  const fieldId = values.fieldId
  if (fieldId) {
    const field = await Field.findOne({ _id: fieldId, ownerId, farmId: farmId || values.farmId, archivedAt: null }).select('_id')
    if (!field) throw new AppError(400, 'INVALID_RELATIONSHIP', 'The selected field does not belong to the selected farm or is archived.')
  }
  if (values.cropId) {
    const crop = await Crop.findOne({ _id: values.cropId, ownerId, farmId: values.farmId, archivedAt: null }).select('_id')
    if (!crop) throw new AppError(400, 'INVALID_RELATIONSHIP', 'The selected crop does not belong to the selected farm or is archived.')
  }
}

function recordId(value) {
  const parsed = objectId.safeParse(value)
  if (!parsed.success) throw new AppError(400, 'INVALID_RECORD_ID', 'The record ID is invalid.')
  return parsed.data
}

function createResourceRouter(resourceName, resource, configuration) {
  const router = Router()
  const createSchema = z.object(resource.fields).strict()
  const updateSchema = createSchema.partial().refine(value => Object.keys(value).length > 0, 'At least one field is required.')
  const listSchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
    farmId: objectId.optional(),
    includeArchived: z.enum(['true', 'false']).default('false'),
  }).strict()
  const { requireAuthentication, requireCsrf } = createAuthenticationMiddleware(configuration)
  router.use(requireAuthentication)

  router.get('/', async (request, response) => {
    const query = parse(listSchema, request.query)
    const filter = { ownerId: request.auth.userId }
    if (query.farmId) filter.farmId = query.farmId
    if (query.includeArchived !== 'true') filter.archivedAt = null
    const [records, total] = await Promise.all([
      resource.model.find(filter).sort({ createdAt: -1, _id: 1 }).skip((query.page - 1) * query.limit).limit(query.limit),
      resource.model.countDocuments(filter),
    ])
    response.json({ data: records.map(serialize), pagination: { page: query.page, limit: query.limit, total } })
  })

  router.post('/', requireCsrf, async (request, response) => {
    const input = parse(createSchema, request.body)
    await validateLinks(request.auth.userId, resource, input)
    const record = await resource.model.create({ ...input, ownerId: request.auth.userId })
    response.status(201).json({ data: serialize(record) })
  })

  router.get('/:id', async (request, response) => {
    const record = await resource.model.findOne({ _id: recordId(request.params.id), ownerId: request.auth.userId })
    if (!record) throw new AppError(404, 'RECORD_NOT_FOUND', 'The requested record was not found.')
    response.json({ data: serialize(record) })
  })

  router.patch('/:id', requireCsrf, async (request, response) => {
    const id = recordId(request.params.id)
    const input = parse(updateSchema, request.body)
    const record = await resource.model.findOne({ _id: id, ownerId: request.auth.userId, archivedAt: null })
    if (!record) throw new AppError(404, 'RECORD_NOT_FOUND', 'The requested record was not found.')
    await validateLinks(request.auth.userId, resource, { ...record.toObject(), ...input })
    Object.assign(record, input)
    await record.save()
    response.json({ data: serialize(record) })
  })

  router.post('/:id/archive', requireCsrf, async (request, response) => {
    if (resourceName === 'crop-activities') {
      throw new AppError(405, 'ARCHIVE_NOT_SUPPORTED', 'Crop activity history cannot be archived individually.')
    }
    const record = await resource.model.findOneAndUpdate(
      { _id: recordId(request.params.id), ownerId: request.auth.userId, archivedAt: null },
      { $set: { archivedAt: new Date() } },
      { returnDocument: 'after', runValidators: true },
    )
    if (!record) throw new AppError(404, 'RECORD_NOT_FOUND', 'The requested record was not found.')
    response.json({ data: serialize(record) })
  })

  return router
}

export function createFarmDataRouter(configuration) {
  const router = Router()
  for (const [path, resource] of Object.entries(resourceDefinitions)) {
    router.use(`/${path}`, createResourceRouter(path, resource, configuration))
  }
  return router
}
