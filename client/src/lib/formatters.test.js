import test from 'node:test'
import assert from 'node:assert/strict'
import { areaFromAcres, areaToAcres, formatArea, formatMoney } from './formatters.js'

test('area formatting converts stored acres to hectares and back', () => {
  const hectares = areaFromAcres(10, 'Hectares')
  assert.ok(Math.abs(hectares - 4.0468564224) < 1e-9)
  assert.ok(Math.abs(areaToAcres(hectares, 'Hectares') - 10) < 1e-9)
  assert.match(formatArea(10, 'Hectares'), /ha$/)
  assert.match(formatArea(10, 'Acres'), /ac$/)
})

test('currency formatter honors the selected display currency', () => {
  assert.match(formatMoney(12500, 'INR (₹)'), /^₹/)
  assert.match(formatMoney(12500, 'USD ($)'), /^\$/)
})
