const PREFIX = 'smartfarm360:v6:'
const LEGACY_PREFIX = 'smartfarm360:'
const GLOBAL_KEYS = new Set(['authUser', 'prototypeAccounts', 'legacyWorkspaceClaim'])
const WORKSPACE_KEYS = ['profile', 'farms', 'fields', 'crops', 'inventory', 'employees', 'irrigation', 'harvest', 'finance', 'equipment', 'tasks', 'activity', 'selectedFarm', 'weatherLocation', 'preferences', 'stockMovements', 'cropActivities', 'attendance', 'equipmentMaintenance', 'equipmentFuel', 'budgets', 'taskComments']
const listeners = new Set()
export const STORE_PREFIX = PREFIX

function safeStorage() {
  try { return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null } catch { return null }
}
function identity() {
  const storage = safeStorage()
  if (!storage) return 'guest'
  try {
    const user = JSON.parse(storage.getItem(PREFIX + 'authUser') || 'null')
    const stableId = String(user?.id || '').trim()
    const email = String(user?.email || '').trim().toLowerCase()
    const owner = stableId || email
    return owner ? encodeURIComponent(owner) : 'guest'
  } catch { return 'guest' }
}
function storageKey(key) {
  return GLOBAL_KEYS.has(key) ? PREFIX + key : `${PREFIX}workspace:${identity()}:${key}`
}
function announce(key, value) {
  listeners.forEach(listener => listener(key, value))
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('smartfarm:store', { detail: { key, value } }))
}
function claimLegacyWorkspace() {
  const storage = safeStorage()
  const owner = identity()
  if (!storage || owner === 'guest') return
  try {
    const claimKey = PREFIX + 'legacyWorkspaceClaim'
    const claimedBy = storage.getItem(claimKey)
    if (claimedBy) return
    for (const key of WORKSPACE_KEYS) {
      const oldValue = storage.getItem(LEGACY_PREFIX + key)
      if (oldValue !== null && storage.getItem(`${PREFIX}workspace:${owner}:${key}`) === null) {
        storage.setItem(`${PREFIX}workspace:${owner}:${key}`, oldValue)
      }
    }
    storage.setItem(claimKey, owner)
  } catch (error) {
    dispatchStorageError('Could not migrate the previous workspace. Export a backup before continuing.', error)
  }
}

function resolveLegacyFarm(farms, relation) {
  const label = String(relation || '').trim().toLowerCase()
  if (!label) return null
  const exact = farms.filter(farm => {
    const name = String(farm.name || '').trim().toLowerCase()
    return label === name || label.startsWith(`${name} ·`) || label.startsWith(`${name} -`)
  })
  if (exact.length === 1) return exact[0]
  if (exact.length > 1) return null
  const prefix = label.split(/[·–—-]/, 1)[0].trim().split(/\s+/)[0]
  if (!prefix) return null
  const firstWord = farms.filter(farm => String(farm.name || '').trim().toLowerCase().split(/\s+/)[0] === prefix)
  return firstWord.length === 1 ? firstWord[0] : null
}

function dispatchStorageError(message, error) {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('smartfarm:storage-error', { detail: { message, errorName: error?.name } }))
}
export function readStore(key, fallback) {
  const storage = safeStorage()
  if (!storage) return fallback
  try {
    if (!GLOBAL_KEYS.has(key) && identity() !== 'guest') claimLegacyWorkspace()
    const value = storage.getItem(storageKey(key))
    return value !== null ? JSON.parse(value) : fallback
  } catch { return fallback }
}
export function writeStore(key, value) {
  const storage = safeStorage()
  if (!storage) {
    const message = 'Browser storage is unavailable. Check your browser privacy settings.'
    dispatchStorageError(message)
    return { ok: false, message }
  }
  try {
    storage.setItem(storageKey(key), JSON.stringify(value))
    announce(key, value)
    return { ok: true }
  } catch (error) {
    const message = error?.name === 'QuotaExceededError'
      ? 'Browser storage is full. Remove an oversized image or export a backup before saving more data.'
      : 'Could not save this change in browser storage. Your previous saved value was preserved.'
    dispatchStorageError(message, error)
    return { ok: false, message, error }
  }
}
export function writeStoreBatch(entries) {
  const storage = safeStorage()
  if (!storage) return { ok: false, message: 'Browser storage is unavailable.' }
  const previous = new Map()
  try {
    for (const [key] of entries) previous.set(storageKey(key), storage.getItem(storageKey(key)))
    for (const [key, value] of entries) storage.setItem(storageKey(key), JSON.stringify(value))
    for (const [key, value] of entries) announce(key, value)
    return { ok: true }
  } catch (error) {
    for (const [key, value] of previous) {
      try { value === null ? storage.removeItem(key) : storage.setItem(key, value) } catch { /* best-effort rollback */ }
    }
    const message = 'The workspace could not be restored. The previous saved data was preserved where possible.'
    dispatchStorageError(message, error)
    return { ok: false, message, error }
  }
}

export function migrateLegacyAuth() {
  const storage = safeStorage()
  if (!storage) return { ok: false }
  try {
    for (const key of ['authUser', 'prototypeAccounts']) {
      const current = storage.getItem(PREFIX + key)
      const legacy = storage.getItem(LEGACY_PREFIX + key)
      if (current === null && legacy !== null) storage.setItem(PREFIX + key, legacy)
    }
    return { ok: true }
  } catch (error) {
    dispatchStorageError('Could not migrate the previous local sign-in. You can create a new demo account.', error)
    return { ok: false, error }
  }
}

export function initializeWorkspace(defaults) {
  const storage = safeStorage()
  const owner = identity()
  if (!storage || owner === 'guest') return { ok: false, message: 'Sign in before initializing a workspace.' }
  try {
    claimLegacyWorkspace()
    const initializedKey = `${PREFIX}workspace:${owner}:__initialized`
    const alreadyInitialized = storage.getItem(initializedKey) === 'true'
    for (const [key, value] of Object.entries(defaults)) {
      const fullKey = storageKey(key)
      if (storage.getItem(fullKey) === null) {
        const initialValue = alreadyInitialized && Array.isArray(value) ? [] : value
        storage.setItem(fullKey, JSON.stringify(initialValue))
      }
    }
    if (!alreadyInitialized) storage.setItem(initializedKey, 'true')
    return { ok: true }
  } catch (error) {
    const message = 'The workspace could not be initialized because browser storage is unavailable or full.'
    dispatchStorageError(message, error)
    return { ok: false, message, error }
  }
}
export function subscribeStore(listener) { listeners.add(listener); return () => listeners.delete(listener) }
export function uid() { return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}` }
export function logActivity(action, module, detail, farmId = null) {
  const log = readStore('activity', [])
  const result = writeStore('activity', [{ id: uid(), action, module, detail, farmId, at: new Date().toISOString() }, ...log].slice(0, 300))
  return result
}
export function exportJson(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url; anchor.download = filename
  document.body.appendChild(anchor); anchor.click(); anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export function csvCell(value) {
  let text = String(value ?? '')
  if (/^[=+@\-\t\r]/.test(text)) text = `'${text}`
  return `"${text.replaceAll('"', '""')}"`
}
export function workspaceBackup() {
  const data = Object.fromEntries(WORKSPACE_KEYS.map(key => [key, readStore(key, null)]))
  return { app: 'SmartFarm 360', schemaVersion: 7, exportedAt: new Date().toISOString(), data }
}
export function validateAndNormalizeBackup(parsed) {
  if (!parsed || parsed.app !== 'SmartFarm 360' || ![2, 3, 4, 5, 6, 7].includes(parsed.schemaVersion)) throw new Error('This is not a supported SmartFarm 360 backup.')
  if (!parsed.data || typeof parsed.data !== 'object' || Array.isArray(parsed.data)) throw new Error('Backup data must be a valid object.')
  const data = { ...parsed.data }
  const requiredArrays = ['farms', 'crops', 'inventory', 'employees', 'irrigation', 'harvest', 'finance', 'equipment', 'tasks', 'activity']
  const optionalArrays = ['fields', 'stockMovements', 'cropActivities', 'attendance', 'equipmentMaintenance', 'equipmentFuel', 'budgets', 'taskComments']
  for (const key of requiredArrays) {
    if (!Array.isArray(data[key])) throw new Error(`Backup is missing a valid ${key} list.`)
  }
  for (const key of optionalArrays) {
    if (parsed.schemaVersion >= 6 && key === 'fields' && !Array.isArray(data[key])) throw new Error('Version 6 backups must include a fields list.')
    if (!Array.isArray(data[key])) data[key] = []
  }
  for (const key of [...requiredArrays, ...optionalArrays]) {
    if (data[key].length > 100000) throw new Error(`${key} contains too many records.`)
    const ids = data[key].map(row => row?.id)
    if (ids.some(id => typeof id !== 'string' || !id.trim()) || new Set(ids).size !== ids.length) throw new Error(`${key} contains missing or duplicate record IDs.`)
    if (data[key].some(row => !row || typeof row !== 'object' || Array.isArray(row))) throw new Error(`${key} contains an invalid record.`)
  }
  const farms = data.farms
  const farmIds = new Set(farms.map(farm => farm.id))
  if (farms.some(farm => typeof farm.name !== 'string' || !farm.name.trim())) throw new Error('Every farm must have a name.')
  if (data.selectedFarm && data.selectedFarm !== 'all' && !farmIds.has(data.selectedFarm)) throw new Error('The selected farm does not exist in this backup.')
  const relatedKeys = ['fields', 'crops', 'employees', 'irrigation', 'harvest', 'finance', 'equipment', 'tasks', 'inventory', 'stockMovements', 'cropActivities', 'attendance', 'equipmentMaintenance', 'equipmentFuel', 'budgets', 'taskComments', 'activity']
  const requiredFarmKeys = new Set(['fields', 'crops', 'employees', 'irrigation', 'harvest', 'finance', 'equipment', 'equipmentFuel', 'equipmentMaintenance', 'tasks', 'budgets'])
  for (const key of relatedKeys) {
    data[key] = data[key].map(row => {
      if (row.farmId && !farmIds.has(row.farmId)) throw new Error(`${key} contains a reference to a farm that is not in the backup.`)
      if (row.farmId) return row
      const match = resolveLegacyFarm(farms, row.farm || row.field)
      if (match) return { ...row, farmId: match.id }
      if (requiredFarmKeys.has(key) && row.id) throw new Error(`${key} record ${row.id} must be linked to a valid farm.`)
      return row
    })
  }
  const fieldIds = new Set(data.fields.map(row => row.id))
  const fieldNames = new Set()
  for (const field of data.fields) {
    if (!field.farmId || !farmIds.has(field.farmId)) throw new Error(`Field ${field.id} must belong to a valid farm.`)
    if (typeof field.name !== 'string' || !field.name.trim()) throw new Error(`Field ${field.id} must have a name.`)
    const uniqueName = `${field.farmId}:${field.name.trim().toLowerCase()}`
    if (fieldNames.has(uniqueName)) throw new Error(`Field name ${field.name} is duplicated within its farm.`)
    fieldNames.add(uniqueName)
    if (parsed.schemaVersion >= 6 && (!Number.isFinite(Number(field.area)) || Number(field.area) <= 0)) throw new Error(`Field ${field.name} must have a positive area.`)
  }
  if (parsed.schemaVersion >= 6) {
    for (const farm of farms) {
      const fieldArea = data.fields.filter(field => field.farmId === farm.id).reduce((sum, field) => sum + Number(field.area || 0), 0)
      if (farm.acres !== undefined && fieldArea > Number(farm.acres)) throw new Error(`Fields exceed the registered acreage of ${farm.name}.`)
    }
  }
  for (const key of ['crops', 'irrigation', 'harvest']) {
    for (const row of data[key]) {
      if (row.fieldId && !fieldIds.has(row.fieldId)) throw new Error(`${key} contains a reference to a missing field.`)
      if (row.fieldId) {
        const linkedField = data.fields.find(field => field.id === row.fieldId)
        if (row.farmId && linkedField.farmId !== row.farmId) throw new Error(`${key} links a field from a different farm.`)
        if (key === 'crops' && row.area !== undefined && Number(row.area) > Number(linkedField.area || 0)) throw new Error(`Crop ${row.id} exceeds its linked field area.`)
      }
    }
  }
  const references = [
    ['crops', 'fieldId', 'fields', 'field'],
    ['irrigation', 'fieldId', 'fields', 'field'],
    ['harvest', 'fieldId', 'fields', 'field'],
    ['stockMovements', 'itemId', 'inventory', 'inventory item'],
    ['cropActivities', 'cropId', 'crops', 'crop'],
    ['attendance', 'employeeId', 'employees', 'employee'],
    ['equipmentMaintenance', 'equipmentId', 'equipment', 'equipment record'],
    ['equipmentFuel', 'equipmentId', 'equipment', 'equipment record'],
    ['finance', 'sourceEquipmentFuelId', 'equipmentFuel', 'equipment fuel log'],
    ['finance', 'sourceEquipmentMaintenanceId', 'equipmentMaintenance', 'equipment maintenance log'],
    ['finance', 'sourceStockMovementId', 'stockMovements', 'stock movement'],
    ['tasks', 'assignedEmployeeId', 'employees', 'assigned employee'],
    ['taskComments', 'taskId', 'tasks', 'task'],
    ['finance', 'sourceHarvestId', 'harvest', 'harvest record'],
  ]
  for (const [source, field, target, label] of references) {
    const targets = new Map(data[target].map(row => [row.id, row]))
    for (const row of data[source]) {
      if (!row[field]) continue
      const linked = targets.get(row[field])
      if (!linked) throw new Error(`${source} contains a reference to a missing ${label}.`)
      if (row.farmId && linked.farmId && row.farmId !== linked.farmId) throw new Error(`${source} links a ${label} from a different farm.`)
    }
  }
  const numericFields = ['acres', 'area', 'quantity', 'reorder', 'unitCost', 'dailyWage', 'duration', 'plannedWater', 'water', 'seedRate', 'rate', 'amount', 'receivedAmount', 'hours', 'cost', 'litres', 'costPerLitre', 'totalCost']
  for (const key of [...requiredArrays, ...optionalArrays]) {
    for (const row of data[key]) {
      for (const field of numericFields) {
        if (row[field] === undefined || row[field] === null || row[field] === '') continue
        const value = Number(row[field])
        if (!Number.isFinite(value) || value < 0) throw new Error(`${key} contains an invalid ${field} value.`)
      }
    }
  }
  for (const key of WORKSPACE_KEYS) {
    if (key in data) continue
    if (['farms', ...requiredArrays.slice(1), ...optionalArrays].includes(key)) data[key] = []
    else if (key === 'selectedFarm') data[key] = 'all'
    else if (key === 'profile' || key === 'preferences') data[key] = {}
    else if (key === 'weatherLocation') data[key] = 'Meerut, Uttar Pradesh'
  }
  return data
}

export function migrateWorkspaceRelations() {
  const farms = readStore('farms', [])
  if (!farms.length) return { ok: true, migrated: 0 }
  let migratedCount = 0
  for (const key of ['fields', 'crops', 'inventory', 'employees', 'irrigation', 'harvest', 'finance', 'equipment', 'tasks']) {
    const rows = readStore(key, [])
    let changed = false
    const next = rows.map(row => {
      if (row.farmId) return row
      const relation = String(row.farm || row.field || '').trim().toLowerCase()
      if (!relation) return row
      const match = resolveLegacyFarm(farms, relation)
      if (match) {
        changed = true
        migratedCount += 1
        return { ...row, farmId: match.id }
      }
      return row
    })
    if (changed) {
      const result = writeStore(key, next)
      if (!result.ok) return { ok: false, migrated: migratedCount, message: result.message }
    }
  }
  const employees = readStore('employees', [])
  const tasks = readStore('tasks', [])
  let taskAssignmentsChanged = false
  const assignedTasks = tasks.map(task => {
    if (task.assignedEmployeeId || !String(task.assigned || '').trim()) return task
    const matches = employees.filter(employee => employee.farmId === task.farmId && String(employee.name || '').trim().toLowerCase() === String(task.assigned).trim().toLowerCase())
    if (matches.length !== 1) return task
    taskAssignmentsChanged = true
    migratedCount += 1
    return { ...task, assignedEmployeeId: matches[0].id }
  })
  if (taskAssignmentsChanged) {
    const result = writeStore('tasks', assignedTasks)
    if (!result.ok) return { ok: false, migrated: migratedCount, message: result.message }
  }
  return { ok: true, migrated: migratedCount }
}

export function resetWorkspace() {
  const owner = identity()
  if (!safeStorage() || owner === 'guest') return { ok: false, message: 'No signed-in workspace is available.' }
  const emptyValues = {
    profile: { unit: 'Acres', currency: 'INR (₹)' },
    selectedFarm: 'all',
    weatherLocation: 'Meerut, Uttar Pradesh',
    preferences: { compactTables: false, emailReminders: false, motion: 'system' },
  }
  const entries = WORKSPACE_KEYS.map(key => [key, Object.hasOwn(emptyValues, key) ? emptyValues[key] : []])
  const result = writeStoreBatch(entries)
  if (!result.ok) return { ok: false, message: result.message, error: result.error }
  announce('workspace-reset', true)
  return { ok: true }
}

export function matchesFarm(row, farm) {
  if (!farm) return true
  return Boolean(row?.farmId && row.farmId === farm.id)
}
