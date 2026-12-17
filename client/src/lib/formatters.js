import { readStore } from './storage.js'

const ACRE_TO_HECTARE = 0.40468564224

export function getWorkspaceDisplaySettings() {
  const profile = readStore('profile', {}) || {}
  return {
    unit: profile.unit === 'Hectares' ? 'Hectares' : 'Acres',
    currency: String(profile.currency || 'INR (₹)'),
  }
}

export function currencySymbol(currency = getWorkspaceDisplaySettings().currency) {
  return String(currency).startsWith('USD') ? '$' : '₹'
}

// Stored financial values are displayed in the workspace's selected currency.
// No foreign-exchange conversion is performed by this local prototype.
export function formatMoney(value, currency = getWorkspaceDisplaySettings().currency) {
  const amount = Number(value || 0)
  const locale = String(currency).startsWith('USD') ? 'en-US' : 'en-IN'
  return `${currencySymbol(currency)}${(Number.isFinite(amount) ? amount : 0).toLocaleString(locale, { maximumFractionDigits: 2 })}`
}

export function areaFromAcres(value, unit = getWorkspaceDisplaySettings().unit) {
  const acres = Number(value || 0)
  return unit === 'Hectares' ? acres * ACRE_TO_HECTARE : acres
}

export function areaToAcres(value, unit = getWorkspaceDisplaySettings().unit) {
  const amount = Number(value || 0)
  return unit === 'Hectares' ? amount / ACRE_TO_HECTARE : amount
}

export function formatArea(value, unit = getWorkspaceDisplaySettings().unit, digits = 2) {
  const amount = areaFromAcres(value, unit)
  const precision = Number.isInteger(amount) ? 0 : digits
  return `${amount.toLocaleString('en-IN', { maximumFractionDigits: precision })} ${unit === 'Hectares' ? 'ha' : 'ac'}`
}

export function areaUnitLabel(unit = getWorkspaceDisplaySettings().unit) {
  return unit === 'Hectares' ? 'hectares' : 'acres'
}
