import test from 'node:test'
import assert from 'node:assert/strict'
import { matchesFarm, csvCell, validateAndNormalizeBackup } from './storage.js'
import * as storageModule from './storage.js'

const farm = { id: 'farm-a', name: 'Green Valley Estate' }
const makeBackup = (overrides = {}) => ({
  app: 'SmartFarm 360', schemaVersion: 6, exportedAt: '2026-12-17T00:00:00.000Z',
  data: {
    farms: [{ id: 'farm-a', name: 'Green Valley Estate' }],
    fields: [{ id: 'field-a', farmId: 'farm-a', name: 'North plot', area: 10 }],
    crops: [{ id: 'crop-a', farmId: 'farm-a', fieldId: 'field-a', crop: 'Wheat' }], inventory: [], employees: [],
    irrigation: [], harvest: [], finance: [], equipment: [], tasks: [], activity: [],
    stockMovements: [], cropActivities: [], attendance: [], equipmentMaintenance: [], equipmentFuel: [], budgets: [], taskComments: [],
    selectedFarm: 'farm-a', profile: {}, preferences: {}, weatherLocation: 'Meerut', ...overrides,
  },
})

test('matchesFarm treats stable IDs as authoritative', () => {
  assert.equal(matchesFarm({ farmId: 'farm-a', farm: 'Riverbend Fields' }, farm), true)
  assert.equal(matchesFarm({ farmId: 'farm-b', farm: 'Green Valley Estate' }, farm), false)
  assert.equal(matchesFarm({ farm: 'Green Valley Estate' }, farm), false)
})

test('matchesFarm treats an absent selected farm as unfiltered', () => {
  assert.equal(matchesFarm({ farmId: 'farm-b' }, null), true)
})

test('CSV export neutralizes formula prefixes and escapes quotes', () => {
  assert.equal(csvCell('=SUM(A1:A2)'), "\"'=SUM(A1:A2)\"")
  assert.equal(csvCell('Farmer "A"'), '"Farmer ""A"""')
})

test('backup validator accepts a complete v6 workspace', () => {
  const normalized = validateAndNormalizeBackup(makeBackup())
  assert.equal(normalized.selectedFarm, 'farm-a')
  assert.equal(normalized.crops[0].farmId, 'farm-a')
  assert.deepEqual(normalized.taskComments, [])
})

test('backup validator rejects duplicate IDs', () => {
  const backup = makeBackup({ inventory: [{ id: 'dup' }, { id: 'dup' }] })
  assert.throws(() => validateAndNormalizeBackup(backup), /duplicate record IDs/)
})

test('backup validator rejects orphaned farm relationships', () => {
  const backup = makeBackup({ crops: [{ id: 'crop-a', farmId: 'missing' }] })
  assert.throws(() => validateAndNormalizeBackup(backup), /farm that is not in the backup/)
})

test('v5 backups receive defaults for newer optional ledgers', () => {
  const backup = makeBackup()
  backup.schemaVersion = 5
  delete backup.data.fields
  delete backup.data.taskComments
  delete backup.data.crops[0].fieldId
  delete backup.data.stockMovements
  delete backup.data.cropActivities
  delete backup.data.attendance
  delete backup.data.equipmentMaintenance
  delete backup.data.equipmentFuel
  delete backup.data.budgets
  const normalized = validateAndNormalizeBackup(backup)
  assert.deepEqual(normalized.taskComments, [])
  assert.deepEqual(normalized.stockMovements, [])
  assert.deepEqual(normalized.fields, [])
  assert.deepEqual(normalized.equipmentFuel, [])
})

test('legacy farm names migrate only when matched exactly to the farm name prefix', () => {
  const backup = makeBackup({ crops: [{ id: 'crop-a', field: 'Green Valley Estate · North plot' }] })
  const normalized = validateAndNormalizeBackup(backup)
  assert.equal(normalized.crops[0].farmId, 'farm-a')
})

class MemoryStorage {
  values = new Map()
  get length() { return this.values.size }
  getItem(key) { return this.values.has(key) ? this.values.get(key) : null }
  setItem(key, value) { this.values.set(String(key), String(value)) }
  removeItem(key) { this.values.delete(key) }
  key(index) { return [...this.values.keys()][index] ?? null }
}

test('account workspaces stay separate on the same browser', () => {
  const previousWindow = globalThis.window
  const localStorage = new MemoryStorage()
  globalThis.window = { localStorage, dispatchEvent: () => true }
  try {
    localStorage.setItem('smartfarm360:v6:authUser', JSON.stringify({ id: 'farmer-a', email: 'a@example.test' }))
    const { initializeWorkspace, readStore: read, writeStore: write } = storageModule
    assert.equal(initializeWorkspace({ farms: [] }).ok, true)
    assert.equal(write('farms', [{ id: 'farm-a', name: 'Farm A' }]).ok, true)
    write('authUser', { id: 'farmer-b', email: 'b@example.test' })
    assert.equal(initializeWorkspace({ farms: [] }).ok, true)
    assert.deepEqual(read('farms', []), [])
    assert.equal(write('farms', [{ id: 'farm-b', name: 'Farm B' }]).ok, true)
    write('authUser', { id: 'farmer-a', email: 'a@example.test' })
    assert.deepEqual(read('farms', []).map(row => row.name), ['Farm A'])
  } finally {
    if (previousWindow === undefined) delete globalThis.window
    else globalThis.window = previousWindow
  }
})

test('reset leaves an empty workspace rather than reseeding demo records', () => {
  const previousWindow = globalThis.window
  const localStorage = new MemoryStorage()
  globalThis.window = { localStorage, dispatchEvent: () => true }
  try {
    localStorage.setItem('smartfarm360:v6:authUser', JSON.stringify({ id: 'farmer-reset', email: 'reset@example.test' }))
    const { initializeWorkspace, readStore: read, writeStore: write, resetWorkspace } = storageModule
    assert.equal(initializeWorkspace({ farms: [{ id: 'demo', name: 'Demo Farm' }] }).ok, true)
    assert.equal(write('farms', [{ id: 'farm-x', name: 'My Farm' }]).ok, true)
    assert.equal(resetWorkspace().ok, true)
    assert.deepEqual(read('farms', [{ id: 'fallback' }]), [])
    assert.equal(initializeWorkspace({ farms: [{ id: 'demo', name: 'Demo Farm' }] }).ok, true)
    assert.deepEqual(read('farms', [{ id: 'fallback' }]), [])
  } finally {
    if (previousWindow === undefined) delete globalThis.window
    else globalThis.window = previousWindow
  }
})



test('workspace reset rolls back earlier keys when a later storage write fails', () => {
  const previousWindow = globalThis.window
  const localStorage = new MemoryStorage()
  globalThis.window = { localStorage, dispatchEvent: () => true }
  try {
    localStorage.setItem('smartfarm360:v6:authUser', JSON.stringify({ id: 'farmer-reset-rollback', email: 'rollback@example.test' }))
    const { initializeWorkspace, writeStore, readStore, resetWorkspace } = storageModule
    assert.equal(initializeWorkspace({ farms: [], finance: [], profile: {} }).ok, true)
    writeStore('farms', [{ id: 'farm-preserved', name: 'Preserved Farm' }])
    writeStore('finance', [{ id: 'expense-preserved', amount: 450 }])
    writeStore('profile', { owner: 'Existing owner', unit: 'Acres' })
    const originalSetItem = localStorage.setItem.bind(localStorage)
    localStorage.setItem = (key, value) => {
      if (key.endsWith(':finance')) throw new Error('Simulated quota failure')
      originalSetItem(key, value)
    }
    const result = resetWorkspace()
    assert.equal(result.ok, false)
    assert.deepEqual(readStore('farms', []), [{ id: 'farm-preserved', name: 'Preserved Farm' }])
    assert.deepEqual(readStore('finance', []), [{ id: 'expense-preserved', amount: 450 }])
    assert.deepEqual(readStore('profile', {}), { owner: 'Existing owner', unit: 'Acres' })
  } finally {
    if (previousWindow === undefined) delete globalThis.window
    else globalThis.window = previousWindow
  }
})

test('v6 backups reject a field attached to a missing farm', () => {
  const backup = makeBackup({ fields: [{ id: 'field-x', farmId: 'missing', name: 'North plot', area: 10 }] })
  assert.throws(() => validateAndNormalizeBackup(backup), /farm that is not in the backup/)
})

test('v6 backups reject crops linked to a field from another farm', () => {
  const backup = makeBackup({
    farms: [{ id: 'farm-a', name: 'Green Valley Estate' }, { id: 'farm-b', name: 'Riverbend' }],
    fields: [{ id: 'field-a', farmId: 'farm-b', name: 'North plot', area: 10 }],
    crops: [{ id: 'crop-a', farmId: 'farm-a', fieldId: 'field-a', crop: 'Wheat' }],
  })
  assert.throws(() => validateAndNormalizeBackup(backup), /different farm/)
})

test('v6 backups validate equipment fuel and linked finance source records', () => {
  const backup = makeBackup({
    equipment: [{ id: 'equipment-a', farmId: 'farm-a', name: 'Tractor' }],
    equipmentFuel: [{ id: 'fuel-a', equipmentId: 'equipment-a', farmId: 'farm-a', litres: 20, costPerLitre: 90, totalCost: 1800 }],
    finance: [{ id: 'finance-a', farmId: 'farm-a', sourceEquipmentFuelId: 'fuel-a', type: 'Expense', amount: 1800 }],
  })
  assert.equal(validateAndNormalizeBackup(backup).equipmentFuel[0].totalCost, 1800)
})

test('legacy abbreviated farm prefixes migrate only when the first farm-name token is unique', () => {
  const backup = makeBackup({
    farms: [
      { id: 'farm-a', name: 'Green Valley Estate' },
      { id: 'farm-b', name: 'Riverbend Fields' },
      { id: 'farm-c', name: 'Sunrise Organics' },
    ],
    harvest: [{ id: 'harvest-a', field: 'Sunrise · Plot A', amount: 1200 }],
  })
  assert.equal(validateAndNormalizeBackup(backup).harvest[0].farmId, 'farm-c')
  const ambiguous = makeBackup({
    farms: [{ id: 'farm-a', name: 'Green Valley Estate' }, { id: 'farm-b', name: 'Green Fields' }],
    crops: [{ id: 'crop-a', field: 'Green · North plot' }],
  })
  assert.throws(() => validateAndNormalizeBackup(ambiguous), /must be linked to a valid farm/)
})

test('v6 backup validation rejects fields whose combined area exceeds farm acreage', () => {
  const backup = makeBackup({ farms: [{ id: 'farm-a', name: 'Green Valley Estate', acres: 8 }] })
  assert.throws(() => validateAndNormalizeBackup(backup), /exceed the registered acreage/)
})

test('v6 backup validation rejects duplicate field names within one farm', () => {
  const backup = makeBackup({ fields: [
    { id: 'field-a', farmId: 'farm-a', name: 'North plot', area: 4 },
    { id: 'field-b', farmId: 'farm-a', name: 'north PLOT', area: 5 },
  ] })
  assert.throws(() => validateAndNormalizeBackup(backup), /duplicated within its farm/)
})

test('v6 backup validation rejects crop acreage larger than its linked field', () => {
  const backup = makeBackup({ crops: [{ id: 'crop-a', farmId: 'farm-a', fieldId: 'field-a', area: 11, crop: 'Wheat' }] })
  assert.throws(() => validateAndNormalizeBackup(backup), /exceeds its linked field area/)
})

test('v6 backup validation rejects linked ledger records assigned to another farm', () => {
  const backup = makeBackup({
    farms: [{ id: 'farm-a', name: 'Green Valley Estate', acres: 50 }, { id: 'farm-b', name: 'Riverbend Fields', acres: 50 }],
    equipment: [{ id: 'equipment-a', farmId: 'farm-a', name: 'Tractor' }],
    equipmentFuel: [{ id: 'fuel-a', equipmentId: 'equipment-a', farmId: 'farm-b', litres: 10, costPerLitre: 90, totalCost: 900 }],
  })
  assert.throws(() => validateAndNormalizeBackup(backup), /different farm/)
})

test('writeStoreBatch rolls earlier keys back when a later write fails', () => {
  const previousWindow = globalThis.window
  class OneKeyFailStorage extends MemoryStorage {
    setItem(key, value) {
      if (String(key).endsWith(':profile')) {
        const error = new Error('Storage quota exceeded')
        error.name = 'QuotaExceededError'
        throw error
      }
      super.setItem(key, value)
    }
  }
  const localStorage = new OneKeyFailStorage()
  globalThis.window = { localStorage, dispatchEvent: () => true }
  try {
    localStorage.setItem('smartfarm360:v6:authUser', JSON.stringify({ id: 'farmer-rollback', email: 'rollback@example.test' }))
    const { writeStoreBatch, readStore } = storageModule
    const result = writeStoreBatch([['farms', [{ id: 'farm-new' }]], ['profile', { farmName: 'New name' }]])
    assert.equal(result.ok, false)
    assert.deepEqual(readStore('farms', []), [])
    assert.deepEqual(readStore('profile', {}), {})
  } finally {
    if (previousWindow === undefined) delete globalThis.window
    else globalThis.window = previousWindow
  }
})


test('v7 backups validate equipment maintenance expense links', () => {
  const backup = makeBackup({
    equipment: [{ id: 'equipment-a', farmId: 'farm-a', name: 'Tractor' }],
    equipmentMaintenance: [{ id: 'service-a', equipmentId: 'equipment-a', farmId: 'farm-a', cost: 2500 }],
    finance: [{ id: 'finance-a', farmId: 'farm-a', sourceEquipmentMaintenanceId: 'service-a', type: 'Expense', amount: 2500 }],
  })
  backup.schemaVersion = 7
  assert.equal(validateAndNormalizeBackup(backup).finance[0].sourceEquipmentMaintenanceId, 'service-a')
})

test('v7 backups reject finance records linked to missing maintenance logs', () => {
  const backup = makeBackup({
    equipment: [{ id: 'equipment-a', farmId: 'farm-a', name: 'Tractor' }],
    finance: [{ id: 'finance-a', farmId: 'farm-a', sourceEquipmentMaintenanceId: 'missing-log', type: 'Expense', amount: 2500 }],
  })
  backup.schemaVersion = 7
  assert.throws(() => validateAndNormalizeBackup(backup), /missing equipment maintenance log/)
})


test('v7 backups validate stock purchase finance links', () => {
  const backup = makeBackup({
    inventory: [{ id: 'item-a', farmId: 'farm-a', item: 'Urea', quantity: 20 }],
    stockMovements: [{ id: 'movement-a', itemId: 'item-a', farmId: 'farm-a', direction: 'Received', quantity: 10 }],
    finance: [{ id: 'finance-a', farmId: 'farm-a', sourceStockMovementId: 'movement-a', type: 'Expense', amount: 1200 }],
  })
  backup.schemaVersion = 7
  assert.equal(validateAndNormalizeBackup(backup).finance[0].sourceStockMovementId, 'movement-a')
})

test('v7 backups reject finance links to missing stock movements', () => {
  const backup = makeBackup({ finance: [{ id: 'finance-a', farmId: 'farm-a', sourceStockMovementId: 'missing', type: 'Expense', amount: 1200 }] })
  backup.schemaVersion = 7
  assert.throws(() => validateAndNormalizeBackup(backup), /missing stock movement/)
})

test('v7 backups validate task assignee employee references and farm ownership', () => {
  const backup = makeBackup({
    employees: [{ id: 'employee-a', farmId: 'farm-a', name: 'Ravi Kumar' }],
    tasks: [{ id: 'task-a', farmId: 'farm-a', assignedEmployeeId: 'employee-a', title: 'Inspect field' }],
  })
  backup.schemaVersion = 7
  assert.equal(validateAndNormalizeBackup(backup).tasks[0].assignedEmployeeId, 'employee-a')
  const missing = makeBackup({ tasks: [{ id: 'task-a', farmId: 'farm-a', assignedEmployeeId: 'missing', title: 'Inspect field' }] })
  missing.schemaVersion = 7
  assert.throws(() => validateAndNormalizeBackup(missing), /missing assigned employee/)
})

test('legacy task assignees link only to a unique employee on the same farm', () => {
  const previousWindow = globalThis.window
  const localStorage = new MemoryStorage()
  globalThis.window = { localStorage, dispatchEvent: () => true }
  try {
    localStorage.setItem('smartfarm360:v6:authUser', JSON.stringify({ id: 'farmer-task-migration', email: 'migration@example.test' }))
    const { initializeWorkspace, writeStore, readStore, migrateWorkspaceRelations } = storageModule
    assert.equal(initializeWorkspace({ farms: [], employees: [], tasks: [] }).ok, true)
    writeStore('farms', [{ id: 'farm-a', name: 'Green Valley' }])
    writeStore('employees', [{ id: 'employee-a', farmId: 'farm-a', name: 'Ravi Kumar' }])
    writeStore('tasks', [{ id: 'task-a', farmId: 'farm-a', assigned: 'Ravi Kumar' }, { id: 'task-b', farmId: 'farm-a', assigned: 'Unknown' }])
    assert.equal(migrateWorkspaceRelations().ok, true)
    const tasks = readStore('tasks', [])
    assert.equal(tasks.find(row => row.id === 'task-a').assignedEmployeeId, 'employee-a')
    assert.equal(tasks.find(row => row.id === 'task-b').assignedEmployeeId, undefined)
  } finally {
    if (previousWindow === undefined) delete globalThis.window
    else globalThis.window = previousWindow
  }
})
