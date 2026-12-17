import { useEffect, useMemo, useState } from 'react'
import { ArrowDownUp, Check, Download, Eye, Filter, MoreHorizontal, Pencil, Plus, Search, SlidersHorizontal, Trash2, X } from 'lucide-react'
import Modal from '../components/Modal'
import ConfirmDialog from '../components/ConfirmDialog'
import EmptyState from '../components/EmptyState'
import { readStore, writeStore, writeStoreBatch, uid, logActivity, exportJson, csvCell, matchesFarm } from '../lib/storage'
import { modules } from './config'
import { formatArea, formatMoney, getWorkspaceDisplaySettings, areaFromAcres, areaToAcres, areaUnitLabel, currencySymbol } from '../lib/formatters'
import { useSearchParams } from 'react-router-dom'
import { nextOccurrenceDate } from '../lib/taskScheduling'

const money = value => formatMoney(value)
const human = value => String(value).replace(/([A-Z])/g,' $1').replace(/^./,letter=>letter.toUpperCase())
const dateKeys = ['date','due','sowingDate','expectedHarvest','joined','lastService','nextService']
function safeDate(value) { if (!value) return ''; const date = new Date(`${value}T00:00:00`); return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}) }
function Metric({label,value,detail,index}) { return <article className={`module-metric-v6 metric-tone-${index%4}`}><span>{label}</span><b>{value}</b><small>{detail}</small></article> }
function FieldControl({field,value,onChange,farms,fields,employees,currentFarmId,unit}) {
  const [name,baseLabel,type,options] = field
  const label = baseLabel.replaceAll('(acres)', `(${areaUnitLabel(unit)})`).replaceAll('(₹)', `(${currencySymbol()})`)
  if (type === 'farmRef' || type === 'farmRefOptional') return <label className="field-v6"><span>{label}</span><select value={value||''} required={type==='farmRef'} onChange={event=>onChange(name,event.target.value)}><option value="">{type==='farmRefOptional'?'Shared workspace':'Select a farm'}</option>{farms.map(farm=><option key={farm.id} value={farm.id}>{farm.name}</option>)}</select></label>
  if (type === 'fieldRef') return <label className="field-v6"><span>{label}</span><select value={value||''} required onChange={event=>onChange(name,event.target.value)}><option value="">Select a field / plot</option>{fields.filter(item=>!currentFarmId||item.farmId===currentFarmId).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
  if (type === 'employeeRefOptional') return <label className="field-v6"><span>{label}</span><select value={value||''} onChange={event=>onChange(name,event.target.value)}><option value="">Unassigned</option>{employees.filter(item=>!currentFarmId||item.farmId===currentFarmId).map(item=><option key={item.id} value={item.id}>{item.name} · {item.role} · {item.status}</option>)}</select></label>
  if (type === 'select') return <label className="field-v6"><span>{label}</span><select value={value??''} required onChange={event=>onChange(name,event.target.value)}><option value="">Choose {label.toLowerCase()}</option>{options.map(option=><option key={option} value={option}>{option}</option>)}</select></label>
  const displayValue = type === 'number' && ['acres','area'].includes(name) && value !== '' && value != null ? areaFromAcres(value, unit) : value
  return <label className="field-v6"><span>{label}</span><input type={type} value={displayValue??''} onChange={event=>{const raw=event.target.value;const next=raw===''?'':Number(raw);onChange(name,type==='number'&&['acres','area'].includes(name)&&raw!==''?areaToAcres(next,unit):type==='number'?next:raw)}} required={!['notes','reference','supplier','batch','serviceProvider','expectedHarvest','email'].includes(name)} min={type==='number'?'0':undefined} step={type==='number'?'any':undefined} placeholder={type==='number'?'0':`Enter ${label.toLowerCase()}`}/></label>
}
function buildNextTask(row, parentId, now = new Date()) {
  const due = nextOccurrenceDate(row.due, row.recurrence, now, row.recurrenceAnchorDay)
  if (!due) return null
  return {
    ...row,
    id: uid(),
    due,
    status: 'To do',
    parentTaskId: parentId,
    recurrenceAnchorDay: row.recurrenceAnchorDay || (row.recurrence === 'Monthly' && row.due ? Number(row.due.slice(-2)) : undefined),
    createdAt: now.toISOString(),
    completedAt: undefined,
  }
}

function downloadCsv(filename,rows,columns) {
  const content = [columns.map(csvCell).join(','),...rows.map(row=>columns.map(column=>csvCell(row[column])).join(','))].join('\n')
  const blob = new Blob([content],{type:'text/csv;charset=utf-8'})
  const url = URL.createObjectURL(blob); const anchor=document.createElement('a');anchor.href=url;anchor.download=filename;document.body.appendChild(anchor);anchor.click();anchor.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000)
}
function metricsFor(key,rows,unit) {
  const count=rows.length
  if(key==='fields')return [{label:'Registered fields',value:count,detail:'Plots across your farms'},{label:'Total field area',value:formatArea(rows.reduce((s,r)=>s+Number(r.area||0),0),unit),detail:'Mapped plot area'},{label:'Active fields',value:rows.filter(r=>r.status==='Active').length,detail:'Available for cultivation'},{label:'Needs attention',value:rows.filter(r=>r.status==='Needs attention').length,detail:'Review these plots'}]
  if(key==='farms')return [{label:'Registered farms',value:count,detail:'Your land register'},{label:'Total farmland',value:formatArea(rows.reduce((s,r)=>s+Number(r.acres||0),0),unit),detail:'Combined acreage'},{label:'Healthy',value:rows.filter(r=>r.status==='Healthy').length,detail:'Marked healthy'},{label:'Needs attention',value:rows.filter(r=>r.status==='Needs attention').length,detail:'Review these locations'}]
  if(key==='crops')return [{label:'Crop records',value:count,detail:'Tracked crop cycles'},{label:'Area under crops',value:formatArea(rows.reduce((s,r)=>s+Number(r.area||0),0),unit),detail:'Recorded crop area'},{label:'Harvest ready',value:rows.filter(r=>r.stage==='Harvest ready').length,detail:'Ready for next steps'},{label:'Needs attention',value:rows.filter(r=>r.status==='Needs attention').length,detail:'Review crop status'}]
  if(key==='inventory')return [{label:'Stock items',value:count,detail:'Tracked supplies'},{label:'Low stock',value:rows.filter(r=>Number(r.quantity||0)<=Number(r.reorder||0)).length,detail:'At or below reorder level'},{label:'Units on hand',value:rows.reduce((s,r)=>s+Number(r.quantity||0),0).toLocaleString('en-IN'),detail:'Across tracked items'},{label:'Categories',value:new Set(rows.map(r=>r.category)).size,detail:'Supply categories'}]
  if(key==='employees')return [{label:'People on record',value:count,detail:'Employee records'},{label:'Active',value:rows.filter(r=>r.status==='Active').length,detail:'Currently active'},{label:'On leave',value:rows.filter(r=>r.status==='On leave').length,detail:'Marked on leave'},{label:'Inactive',value:rows.filter(r=>r.status==='Inactive').length,detail:'Not currently active'}]
  if(key==='irrigation'){const planned=rows.reduce((s,r)=>s+Number(r.plannedWater||0),0);const actual=rows.reduce((s,r)=>s+Number(r.water||0),0);return [{label:'Water records',value:count,detail:'Recorded schedules'},{label:'Scheduled',value:rows.filter(r=>r.status==='Scheduled').length,detail:'Upcoming activity'},{label:'Planned water',value:`${planned.toLocaleString('en-IN')} L`,detail:'Planned volume'},{label:'Actual water',value:`${actual.toLocaleString('en-IN')} L`,detail:`${planned?Math.round(actual/planned*100):0}% of planned volume`}]}
  if(key==='harvest')return [{label:'Harvest records',value:count,detail:'Recorded batches'},{label:'Quantity',value:rows.reduce((s,r)=>s+Number(r.quantity||0),0).toLocaleString('en-IN'),detail:'Recorded units'},{label:'Sales value',value:money(rows.filter(r=>['Sold','Dispatched'].includes(r.status)).reduce((s,r)=>s+Number(r.amount||0),0)),detail:'Marked sold or dispatched'},{label:'Payments pending',value:rows.filter(r=>r.paymentStatus!=='Paid').length,detail:'Follow up with buyers'}]
  if(key==='finance'){const income=rows.filter(r=>r.type==='Income').reduce((s,r)=>s+Number(r.amount||0),0);const expense=rows.filter(r=>r.type==='Expense').reduce((s,r)=>s+Number(r.amount||0),0);return [{label:'Transactions',value:count,detail:'Saved entries'},{label:'Income',value:money(income),detail:'Recorded inflow'},{label:'Expenses',value:money(expense),detail:'Recorded outflow'},{label:'Net balance',value:money(income-expense),detail:'Income less expenses'}]}
  if(key==='equipment')return [{label:'Equipment records',value:count,detail:'Tracked assets'},{label:'Available',value:rows.filter(r=>r.status==='Available').length,detail:'Ready for work'},{label:'In use',value:rows.filter(r=>r.status==='In use').length,detail:'Currently in operation'},{label:'Maintenance',value:rows.filter(r=>r.status==='Under maintenance').length,detail:'Requires servicing'}]
  if(key==='tasks')return [{label:'All tasks',value:count,detail:'Recorded work'},{label:'To do',value:rows.filter(r=>r.status==='To do').length,detail:'Not started'},{label:'In progress',value:rows.filter(r=>r.status==='In progress').length,detail:'Underway'},{label:'Completed',value:rows.filter(r=>r.status==='Completed').length,detail:'Finished work'}]
  return [{label:'Records',value:count,detail:'Saved in workspace'}]
}
function statusClass(value){const v=String(value||'').toLowerCase();if(['healthy','on track','completed','paid','available','sold','dispatched','active'].includes(v))return 'status-good';if(['needs attention','high','pending','under maintenance','harvest ready','on leave'].includes(v))return 'status-warn';if(['inactive','skipped','to do','low'].includes(v))return 'status-muted';return 'status-neutral'}
const normalizedText=value=>String(value||'').trim().toLowerCase()
function matchesFarmLabel(value,name){const label=normalizedText(value);const farmName=normalizedText(name);return Boolean(farmName&&(label===farmName||label.startsWith(`${farmName} ·`)||label.startsWith(`${farmName} -`)))}
function matchesFieldLabel(value,name){const label=normalizedText(value);const fieldName=normalizedText(name);return Boolean(fieldName&&(label===fieldName||label.endsWith(` · ${fieldName}`)||label.endsWith(` - ${fieldName}`)))}
function belongsToFarm(record,farm){return record?.farmId===farm?.id||(!record?.farmId&&matchesFarmLabel(record?.farm||record?.field,farm?.name))}
function belongsToLegacyName(record,entity,idField,labelField){if(!record||!entity||record[idField])return false;const sameFarm=record.farmId===entity.farmId||(!record.farmId&&matchesFarmLabel(record.farm,entity.farm));return sameFarm&&normalizedText(record[labelField])===normalizedText(entity.name||entity.item)}
function belongsToField(record,field){if(record?.fieldId===field?.id)return true;if(record?.fieldId||!field)return false;const relation=record.fieldName||record.field;const sameFarm=record.farmId===field.farmId||(!record.farmId&&(matchesFarmLabel(record.farm,field.farm)||matchesFarmLabel(relation,field.farm)));return sameFarm&&matchesFieldLabel(relation,field.name)}
function renameFarmLabel(value,oldName,newName){const label=String(value||'');if(matchesFarmLabel(label,oldName))return `${newName}${label.slice(String(oldName).length)}`;return newName}

export default function ModulePage({moduleKey,globalQuery=''}) {
  const config=modules[moduleKey]
  const [searchParams, setSearchParams] = useSearchParams()
  const displaySettings = getWorkspaceDisplaySettings()
  const areaUnit = displaySettings.unit
  const [rows,setRows]=useState(()=>readStore(moduleKey,config.seed))
  const [farms,setFarms]=useState(()=>readStore('farms',modules.farms.seed))
  const [fields,setFields]=useState(()=>readStore('fields',modules.fields.seed))
  const [employees,setEmployees]=useState(()=>readStore('employees',modules.employees.seed))
  const [selectedFarm,setSelectedFarm]=useState(()=>readStore('selectedFarm','all'))
  const [search,setSearch]=useState('')
  const [status,setStatus]=useState('All')
  const [category,setCategory]=useState('All')
  const [sort,setSort]=useState('newest')
  const [editing,setEditing]=useState(null)
  const [form,setForm]=useState({})
  const [viewing,setViewing]=useState(null)
  const [deleteTarget,setDeleteTarget]=useState(null)
  const [fuelDeleteTarget,setFuelDeleteTarget]=useState(null)
  const [maintenanceDeleteTarget,setMaintenanceDeleteTarget]=useState(null)
  const [notice,setNotice]=useState('')
  const [workflowOpen,setWorkflowOpen]=useState(false)
  const [workflowForm,setWorkflowForm]=useState({})
  const [workflowKind,setWorkflowKind]=useState('default')
  const [workflowError,setWorkflowError]=useState('')
  const [extraRevision,setExtraRevision]=useState(0)
  const farm = farms.find(item=>item.id===selectedFarm)
  const scopedExtra = key => readStore(key,[]).filter(row=>selectedFarm==='all'||row.farmId===selectedFarm)
  const stockMovementRows = scopedExtra('stockMovements')
  const cropActivityRows = scopedExtra('cropActivities')
  const attendanceRows = scopedExtra('attendance')
  const maintenanceRows = scopedExtra('equipmentMaintenance')
  const fuelRows = scopedExtra('equipmentFuel')
  const budgetRows = scopedExtra('budgets')
  const taskCommentRows = scopedExtra('taskComments')
  const farmFiltered = selectedFarm==='all'||!farm ? rows : moduleKey==='farms' ? rows.filter(row=>row.id===selectedFarm) : moduleKey==='inventory' ? rows.filter(row=>row.farmId===selectedFarm||!row.farmId) : rows.filter(row=>matchesFarm(row,farm))
  const editingRecord = editing && editing !== 'new' ? rows.find(row=>row.id===editing) : null
  const editingOutsideScope = Boolean(selectedFarm!=='all'&&editingRecord?.farmId&&editingRecord.farmId!==selectedFarm)
  const formFarmOptions = selectedFarm==='all'||editingOutsideScope ? farms : farms.filter(item=>item.id===selectedFarm)
  const workflowDisabled = moduleKey==='finance' ? !farms.some(item=>selectedFarm==='all'||item.id===selectedFarm) : farmFiltered.length===0
  const term = (globalQuery||search).trim().toLowerCase()
  const categories = [...new Set(farmFiltered.map(row=>row.category||row.type||row.priority||row.method||row.role).filter(Boolean))]
  const states = [...new Set(farmFiltered.map(row=>row.status||row.stage).filter(Boolean))]
  const visible = useMemo(()=>{
    const result=farmFiltered.filter(row=>{
      const text=Object.values(row).map(value=>String(value??'').toLowerCase()).join(' ')
      const searchMatch=!term||text.includes(term)
      const state=row.status||row.stage||''
      const statusMatch=status==='All'||(status==='Low stock'&&moduleKey==='inventory'?Number(row.quantity||0)<=Number(row.reorder||0):state===status)
      const rowCategory=row.category||row.type||row.priority||row.method||row.role||''
      const categoryMatch=category==='All'||rowCategory===category
      return searchMatch&&statusMatch&&categoryMatch
    })
    return [...result].sort((a,b)=>{
      if(sort==='name')return String(a.name||a.item||a.crop||a.title||'').localeCompare(String(b.name||b.item||b.crop||b.title||''))
      if(sort==='oldest')return String(a.date||a.due||a.sowingDate||'').localeCompare(String(b.date||b.due||b.sowingDate||''))
      return String(b.date||b.due||b.sowingDate||b.joined||'').localeCompare(String(a.date||a.due||a.sowingDate||a.joined||''))
    })
  },[farmFiltered,term,status,category,sort,moduleKey])

  const requestedRecordId = searchParams.get('record')
  const requestedRecord = requestedRecordId ? rows.find(row => row.id === requestedRecordId) : null
  const activeViewing = viewing || requestedRecord
  const closeViewing = () => {
    setViewing(null)
    if (searchParams.has('record')) {
      const nextParams = new URLSearchParams(searchParams)
      nextParams.delete('record')
      setSearchParams(nextParams, { replace: true })
    }
  }

  useEffect(()=>{
    const sync=event=>{
      if(event.detail?.key===moduleKey)setRows(event.detail.value)
      if(event.detail?.key==='fields')setFields(event.detail.value)
      if(event.detail?.key==='employees')setEmployees(event.detail.value)
      if(event.detail?.key==='selectedFarm')setSelectedFarm(event.detail.value)
      if(event.detail?.key==='profile')setExtraRevision(value=>value+1)
      if(event.detail?.key==='farms'){
        const next=event.detail.value;setFarms(next)
        if(selectedFarm!=='all'&&!next.some(item=>item.id===selectedFarm)){setSelectedFarm('all');writeStore('selectedFarm','all')}
      }
    }
    window.addEventListener('smartfarm:store',sync)
    return()=>window.removeEventListener('smartfarm:store',sync)
  },[moduleKey,selectedFarm])

  const saveRows=next=>{const result=writeStore(moduleKey,next);if(!result.ok){setNotice(result.message);return false}setRows(next);return true}
  const openNew=()=>{setEditing('new');setForm(moduleKey==='farms'?{}:{farmId:selectedFarm==='all'?'':selectedFarm})}
  const openEdit=row=>{if(moduleKey==='tasks'){const matches=employees.filter(employee=>employee.farmId===row.farmId&&String(employee.name||'').trim().toLowerCase()===String(row.assigned||'').trim().toLowerCase());setEditing(row.id);setForm({...row,assignedEmployeeId:row.assignedEmployeeId||(matches.length===1?matches[0].id:'')});return}if(moduleKey==='finance'&&(row.sourceHarvestId||row.sourceEquipmentFuelId||row.sourceEquipmentMaintenanceId||row.sourceStockMovementId)){setNotice('This transaction is linked to an operational record. Update it from its source module to keep both records in sync.');return}setEditing(row.id);setForm({...row})}
  const save=event=>{
    event.preventDefault();setNotice('')
    for(const [key,label,type] of config.fields){if(type==='farmRef'&&!form[key]){setNotice('Choose a farm before saving this record.');return}if(!['notes','reference','supplier','batch','serviceProvider','expectedHarvest','email','farmId','receivedAmount','assignedEmployeeId'].includes(key)&&String(form[key]??'').trim()===''){setNotice(`${label} is required.`);return}if(type==='number'&&(!Number.isFinite(Number(form[key]))||Number(form[key])<0)){setNotice(`${label} must be a valid non-negative number.`);return}}
    if(config.fields.some(field=>field[2]==='farmRef')&&(!form.farmId||!farms.some(item=>item.id===form.farmId))){setNotice('Choose a valid farm from the list.');return}
    if(form.farmId&&!farms.some(item=>item.id===form.farmId)){setNotice('The selected farm is no longer available. Choose a valid farm.');return}
    if(moduleKey==='tasks'&&form.assignedEmployeeId){const assignee=employees.find(item=>item.id===form.assignedEmployeeId);if(!assignee||assignee.farmId!==form.farmId){setNotice('Choose an employee assigned to the same farm as this task.');return}}
    if(moduleKey==='inventory'&&editing!=='new'){
      const original=rows.find(item=>item.id===editing)
      const hasMovements=readStore('stockMovements',[]).some(item=>item.itemId===editing||belongsToLegacyName(item,original,'itemId','item'))
      if(hasMovements&&String(original?.farmId||'')!==String(form.farmId||'')){setNotice('This stock item has movement history. Its farm assignment cannot be changed without breaking the ledger.');return}
      if(hasMovements&&(Number(original?.quantity||0)!==Number(form.quantity||0)||original?.unit!==form.unit)){setNotice('This stock item has a movement ledger. Use Record stock movement to change its quantity; its unit cannot be changed after the first movement.');return}
    }
    if(moduleKey==='equipment'&&editing!=='new'){
      const original=rows.find(item=>item.id===editing)
      const history=readStore('equipmentMaintenance',[]).concat(readStore('equipmentFuel',[]))
      const linkedHistory=history.some(item=>item.equipmentId===editing||(!item.equipmentId&&item.farmId===original?.farmId&&String(item.equipment||'').trim().toLowerCase()===String(original?.name||'').trim().toLowerCase()))
      if(linkedHistory&&original?.farmId!==form.farmId){setNotice('This equipment has service or fuel history. Its farm assignment cannot be changed without breaking the ledger.');return}
    }
    if(moduleKey==='employees'&&editing!=='new'){
      const original=rows.find(item=>item.id===editing)
      const attendance=readStore('attendance',[])
      const tasks=readStore('tasks',[])
      const linked=attendance.some(item=>item.employeeId===editing)||tasks.some(item=>item.assignedEmployeeId===editing)
      const legacyAttendance=attendance.some(item=>!item.employeeId&&item.farmId===original?.farmId&&String(item.employee||'').trim().toLowerCase()===String(original?.name||'').trim().toLowerCase())
      const legacyTasks=tasks.some(item=>!item.assignedEmployeeId&&item.farmId===original?.farmId&&String(item.assigned||'').trim().toLowerCase()===String(original?.name||'').trim().toLowerCase())
      if((linked||legacyAttendance||legacyTasks)&&original?.farmId!==form.farmId){setNotice('This employee has attendance or task history. Keep the employee on the same farm so historical records remain correctly linked.');return}
    }
    const keepExistingFarmOutsideScope=Boolean(editingRecord?.farmId&&editingRecord.farmId===form.farmId)
    if(selectedFarm!=='all'&&moduleKey!=='farms'&&moduleKey!=='inventory'&&form.farmId!==selectedFarm&&!keepExistingFarmOutsideScope){setNotice('This workspace view is limited to the selected farm. Choose that farm before saving.');return}
    if(selectedFarm!=='all'&&moduleKey==='inventory'&&form.farmId&&form.farmId!==selectedFarm&&!keepExistingFarmOutsideScope){setNotice('This inventory view is limited to the selected farm or shared workspace.');return}
    if(config.fields.some(field=>field[2]==='fieldRef')){const linkedField=fields.find(item=>item.id===form.fieldId);if(!linkedField||linkedField.farmId!==form.farmId){setNotice('Choose a field that belongs to the selected farm.');return}}
    if(moduleKey==='fields'){
      const duplicate=rows.some(row=>row.id!==editing&&row.farmId===form.farmId&&String(row.name||'').trim().toLowerCase()===String(form.name||'').trim().toLowerCase())
      if(duplicate){setNotice('This field name is already used on the selected farm. Choose a distinct name.');return}
      const original=rows.find(row=>row.id===editing)
      const linkedRecords=original?['crops','irrigation','harvest'].some(key=>readStore(key,[]).some(item=>belongsToField(item,original))):false
      if(original&&original.farmId!==form.farmId&&linkedRecords){setNotice('This field is linked to crop, irrigation or harvest records. Keep it on its current farm until those records are reassigned.');return}
      const linkedCropArea=Math.max(0,...readStore('crops',[]).filter(item=>item.fieldId===editing||(original&&belongsToField(item,original))).map(item=>Number(item.area||0)))
      if(editing!=='new'&&Number(form.area||0)<linkedCropArea){setNotice(`This field has ${linkedCropArea.toLocaleString('en-IN')} acres of crop records. Increase the field area or update those crop records first.`);return}
      const farmArea=farms.find(item=>item.id===form.farmId)?.acres
      const otherArea=rows.filter(item=>item.farmId===form.farmId&&item.id!==editing).reduce((sum,item)=>sum+Number(item.area||0),0)
      if(farmArea!==undefined&&otherArea+Number(form.area||0)>Number(farmArea)){setNotice(`The field area exceeds the farm's remaining registered area (${formatArea(Math.max(0,Number(farmArea)-otherArea),areaUnit)}).`);return}
    }
    if(moduleKey==='harvest'){const total=Number(form.amount||0);const received=form.receivedAmount===''||form.receivedAmount==null?(form.paymentStatus==='Paid'?total:0):Number(form.receivedAmount);if(!Number.isFinite(total)||total<=0){setNotice('Enter a sale amount greater than zero.');return}if(!Number.isFinite(received)||received<0||received>total){setNotice('Payment received must be between zero and the sale amount.');return}if(form.paymentStatus==='Paid'&&received!==total){setNotice('A fully paid sale must have the full sale amount recorded as received.');return}if(form.paymentStatus==='Partially paid'&&(received<=0||received>=total)){setNotice('For a partially paid sale, record an amount greater than zero and less than the sale total.');return}if(form.paymentStatus==='Pending'&&received!==0){setNotice('A pending sale cannot have a received payment amount.');return}if(!['Sold','Dispatched'].includes(form.status)&&form.paymentStatus!=='Pending'){setNotice('Record a sale as Sold or Dispatched before entering a buyer payment.');return}}
    if(moduleKey==='farms'){
      const duplicate=rows.some(row=>row.id!==editing&&String(row.name||'').trim().toLowerCase()===String(form.name||'').trim().toLowerCase())
      if(duplicate){setNotice('A farm with this name already exists. Choose a distinct name.');return}
      const usedArea=readStore('fields',[]).filter(field=>field.farmId===(editing==='new'?null:editing)).reduce((sum,field)=>sum+Number(field.area||0),0)
      if(!Number.isFinite(Number(form.acres))||Number(form.acres)<=0){setNotice(`Farm area must be greater than zero ${areaUnitLabel(areaUnit)}.`);return}
      if(editing!=='new'&&usedArea>Number(form.acres)){setNotice(`This farm has ${formatArea(usedArea,areaUnit)} assigned to fields. Increase the farm area or reduce field areas first.`);return}
    }
    if(moduleKey==='fields'&&(!Number.isFinite(Number(form.area))||Number(form.area)<=0)){setNotice(`Field area must be greater than zero ${areaUnitLabel(areaUnit)}.`);return}
    if(moduleKey==='crops'){const linkedField=fields.find(item=>item.id===form.fieldId);if(linkedField&&Number(form.area)>Number(linkedField.area)){setNotice(`Crop area cannot exceed the selected field's ${formatArea(linkedField.area,areaUnit)}.`);return}}
    const normalized={...form}
    if(moduleKey==='tasks'){const assignee=employees.find(item=>item.id===form.assignedEmployeeId);normalized.assignedEmployeeId=assignee?.id||'';normalized.assigned=assignee?.name||''}
    if(normalized.farmId){const selected=farms.find(item=>item.id===normalized.farmId);if(selected){normalized.farm=selected.name}}
    if(normalized.fieldId){const selectedField=fields.find(item=>item.id===normalized.fieldId);if(selectedField)normalized.fieldName=selectedField.name}
    else if(moduleKey==='inventory')normalized.farm='Shared workspace'
    const id=editing==='new'?uid():editing
    const now=new Date()
    let generatedTask=null
    const originalTask=moduleKey==='tasks'&&editing!=='new'?rows.find(row=>row.id===editing):null
    if(originalTask&&originalTask.status!=='Completed'&&normalized.status==='Completed'){
      normalized.completedAt=now.toISOString()
      generatedTask=buildNextTask(normalized,id,now)
    }
    let next=editing==='new'?[{...normalized,id,createdAt:now.toISOString()},...rows]:rows.map(row=>row.id===editing?{...normalized,id}:row)
    if(generatedTask)next=[generatedTask,...next]
    if(moduleKey==='harvest'){
      const financeRows=readStore('finance',modules.finance.seed)
      const linked=financeRows.find(row=>row.sourceHarvestId===id)||(()=>{const candidates=financeRows.filter(row=>!row.sourceHarvestId&&normalized.invoice&&row.reference===normalized.invoice&&row.category==='Crop sales'&&row.type==='Income');return candidates.length===1?candidates[0]:null})()
      const sold=['Sold','Dispatched'].includes(normalized.status)
      const received=normalized.receivedAmount===''||normalized.receivedAmount==null?(normalized.paymentStatus==='Paid'?Number(normalized.amount||0):0):Number(normalized.receivedAmount)
      const hasReceivedPayment=sold&&received>0
      let nextFinance=financeRows
      if(hasReceivedPayment){
        const linkedEntry={...(linked||{}),id:linked?.id||uid(),sourceHarvestId:id,title:`Harvest payment · ${normalized.crop||'Produce'}`,type:'Income',category:'Crop sales',amount:received,date:normalized.date||new Date().toISOString().slice(0,10),farmId:normalized.farmId,reference:normalized.invoice||`Harvest ${id}`,paymentMethod:linked?.paymentMethod||'Other',notes:`Automatically linked payment received against a ${money(Number(normalized.amount||0))} harvest sale.`}
        nextFinance=linked?[linkedEntry,...financeRows.filter(row=>row.id!==linked.id)]:[linkedEntry,...financeRows]
      }else if(linked){nextFinance=financeRows.filter(row=>row.id!==linked.id)}
      const batch=writeStoreBatch([['harvest',next],['finance',nextFinance]])
      if(!batch.ok){setNotice(batch.message);return}
      setRows(next)
    }else if(moduleKey==='equipment'&&editing!=='new'){
      const fuelLogs=readStore('equipmentFuel',[]);const maintenanceLogs=readStore('equipmentMaintenance',[]);const financeRows=readStore('finance',modules.finance.seed);const original=rows.find(row=>row.id===id)
      const isFuelLinked=item=>item.equipmentId===id||belongsToLegacyName(item,original,'equipmentId','equipment')
      const isMaintenanceLinked=item=>item.equipmentId===id||belongsToLegacyName(item,original,'equipmentId','equipment')
      const nextFuel=fuelLogs.map(item=>isFuelLinked(item)?{...item,equipmentId:id,equipment:normalized.name,farmId:item.farmId||normalized.farmId||null}:item)
      const nextMaintenance=maintenanceLogs.map(item=>isMaintenanceLinked(item)?{...item,equipmentId:id,equipment:normalized.name,farmId:item.farmId||normalized.farmId||null}:item)
      const fuelIds=new Set(nextFuel.filter(item=>item.equipmentId===id).map(item=>item.id));const maintenanceIds=new Set(nextMaintenance.filter(item=>item.equipmentId===id).map(item=>item.id))
      const nextFinance=financeRows.map(item=>item.sourceEquipmentFuelId&&fuelIds.has(item.sourceEquipmentFuelId)?{...item,title:`Fuel · ${normalized.name}`} : item.sourceEquipmentMaintenanceId&&maintenanceIds.has(item.sourceEquipmentMaintenanceId)?{...item,title:`Maintenance · ${normalized.name}`} : item)
      const batch=writeStoreBatch([['equipment',next],['equipmentFuel',nextFuel],['equipmentMaintenance',nextMaintenance],['finance',nextFinance]])
      if(!batch.ok){setNotice(batch.message);return}setRows(next)
    }else if(moduleKey==='inventory'&&editing!=='new'&&readStore('stockMovements',[]).some(item=>item.itemId===id||belongsToLegacyName(item,rows.find(row=>row.id===id),'itemId','item'))){
      const movements=readStore('stockMovements',[]);const original=rows.find(row=>row.id===id);const nextMovements=movements.map(item=>item.itemId===id||belongsToLegacyName(item,original,'itemId','item')?{...item,itemId:id,item:normalized.item,farmId:item.farmId||normalized.farmId||null}:item);const movementIds=new Set(nextMovements.filter(item=>item.itemId===id).map(item=>item.id));const financeRows=readStore('finance',modules.finance.seed);const nextFinance=financeRows.map(item=>item.sourceStockMovementId&&movementIds.has(item.sourceStockMovementId)?{...item,title:`Stock purchase · ${normalized.item}`} : item);const batch=writeStoreBatch([['inventory',next],['stockMovements',nextMovements],['finance',nextFinance]]);if(!batch.ok){setNotice(batch.message);return}setRows(next)
    }else if(moduleKey==='employees'&&editing!=='new'){
      const original=rows.find(item=>item.id===id)
      const attendance=readStore('attendance',[]).map(item=>item.employeeId===id||belongsToLegacyName(item,original,'employeeId','employee')?{...item,employeeId:id,employee:normalized.name,farmId:item.farmId||normalized.farmId||null}:item)
      const tasks=readStore('tasks',[]).map(item=>item.assignedEmployeeId===id||belongsToLegacyName(item,original,'assignedEmployeeId','assigned')?{...item,assignedEmployeeId:id,assigned:normalized.name,farmId:item.farmId||normalized.farmId||null}:item)
      const batch=writeStoreBatch([['employees',next],['attendance',attendance],['tasks',tasks]])
      if(!batch.ok){setNotice(batch.message);return}setRows(next)
    }else if(moduleKey==='farms'&&editing!=='new'){
      const entries=[['farms',next]]
      const originalFarm=rows.find(item=>item.id===id)
      if(originalFarm?.name!==normalized.name){
        for(const key of ['fields','crops','inventory','employees','irrigation','harvest','finance','equipment','tasks','stockMovements','cropActivities','attendance','equipmentMaintenance','equipmentFuel','budgets','taskComments']){
          const records=readStore(key,[]);const changed=records.map(item=>{
            if(!belongsToFarm(item,originalFarm))return item
            const sourceLabel=item.farm||item.field
            const nextLabel=renameFarmLabel(sourceLabel,originalFarm.name,normalized.name)
            return {...item,farmId:id,...(item.farm!==undefined?{farm:nextLabel}:{field:nextLabel})}
          })
          if(records.some((item,index)=>changed[index]!==item))entries.push([key,changed])
        }
      }
      const batch=writeStoreBatch(entries)
      if(!batch.ok){setNotice(batch.message);return}setRows(next)
    }else if(moduleKey==='fields'&&editing!=='new'){
      const entries=[['fields',next]]
      const originalField=rows.find(item=>item.id===id)
      if(originalField?.name!==normalized.name){
        for(const key of ['crops','irrigation','harvest']){
          const records=readStore(key,[]);const changed=records.map(item=>belongsToField(item,originalField)?{...item,fieldId:id,fieldName:normalized.name,farmId:item.farmId||normalized.farmId}:item)
          if(records.some((item,index)=>changed[index]!==item))entries.push([key,changed])
        }
      }
      const batch=writeStoreBatch(entries)
      if(!batch.ok){setNotice(batch.message);return}setRows(next)
    }else if(moduleKey==='crops'&&editing!=='new'){
      const activities=readStore('cropActivities',[]).map(item=>item.cropId===id?{...item,crop:normalized.crop}:item)
      const batch=writeStoreBatch([['crops',next],['cropActivities',activities]])
      if(!batch.ok){setNotice(batch.message);return}setRows(next)
    }else if(moduleKey==='tasks'&&editing!=='new'){
      const comments=readStore('taskComments',[]).map(item=>item.taskId===id?{...item,task:normalized.title}:item)
      const batch=writeStoreBatch([['tasks',next],['taskComments',comments]])
      if(!batch.ok){setNotice(batch.message);return}setRows(next)
    }else if(!saveRows(next))return
    const relatedId=normalized.farmId||(moduleKey==='farms'?id:null)
    logActivity(editing==='new'?'Created':'Updated',config.title,`${config.singular}: ${normalized[config.fields.find(field=>field[0]!=='farmId')?.[0]]||'record'}`,relatedId)
    if(generatedTask)logActivity('Recurring task created',config.title,`${generatedTask.title} · due ${generatedTask.due}`,generatedTask.farmId||null)
    setEditing(null);setForm({})
  }
  const requestDelete=row=>{
    if(moduleKey==='finance'&&(row.sourceHarvestId||row.sourceEquipmentFuelId||row.sourceEquipmentMaintenanceId||row.sourceStockMovementId)){setNotice('This transaction is linked to an operational record. Update or remove it from its source module instead.');return}
    const relatedStores={farms:['fields','crops','inventory','employees','irrigation','harvest','finance','equipment','tasks','stockMovements','cropActivities','attendance','equipmentMaintenance','equipmentFuel','budgets','taskComments'],fields:['crops','irrigation','harvest'],inventory:['stockMovements'],crops:['cropActivities'],employees:['attendance','tasks'],equipment:['equipmentMaintenance','equipmentFuel'],tasks:[]}
    const relatedIdFields={stockMovements:'itemId',cropActivities:'cropId',attendance:'employeeId',tasks:'assignedEmployeeId',equipmentMaintenance:'equipmentId',equipmentFuel:'equipmentId',taskComments:'taskId'}
    const dependencies=(relatedStores[moduleKey]||[]).reduce((total,key)=>{
      const linked=readStore(key,[]).filter(item=>{
        if(moduleKey==='farms')return belongsToFarm(item,row)
        if(moduleKey==='fields')return belongsToField(item,row)
        if(moduleKey==='employees')return key==='attendance'?item.employeeId===row.id||belongsToLegacyName(item,row,'employeeId','employee'):item.assignedEmployeeId===row.id||belongsToLegacyName(item,row,'assignedEmployeeId','assigned')
        if(moduleKey==='equipment')return item.equipmentId===row.id||belongsToLegacyName(item,row,'equipmentId','equipment')
        if(moduleKey==='inventory')return item.itemId===row.id||belongsToLegacyName(item,row,'itemId','item')
        if(key in relatedIdFields)return item[relatedIdFields[key]]===row.id
        return item.farmId===row.id
      })
      return total+linked.length
    },0)
    if(dependencies){setNotice(`This ${config.singular} has ${dependencies} linked history or operational records. Reassign or remove those records first.`);return}
    setDeleteTarget(row)
  }
  const remove=()=>{
    if(!deleteTarget)return
    const nextRows=rows.filter(row=>row.id!==deleteTarget.id)
    let result
    if(moduleKey==='harvest'){
      const finance=readStore('finance',modules.finance.seed)
      result=writeStoreBatch([['harvest',nextRows],['finance',finance.filter(row=>row.sourceHarvestId!==deleteTarget.id)]])
      if(result.ok)setRows(nextRows);else setNotice(result.message)
    }else if(moduleKey==='tasks'){
      const comments=readStore('taskComments',[]).filter(item=>item.taskId!==deleteTarget.id)
      result=writeStoreBatch([['tasks',nextRows],['taskComments',comments]])
      if(result.ok)setRows(nextRows);else setNotice(result.message)
    }else if(moduleKey==='farms'){
      const activity=readStore('activity',[]).map(item=>item.farmId===deleteTarget.id?{...item,farmId:null,detail:`${item.detail} · ${deleteTarget.name} (farm removed)`}:item)
      result=writeStoreBatch([['farms',nextRows],['activity',activity],...(readStore('selectedFarm','all')===deleteTarget.id?[['selectedFarm','all']]:[])])
      if(result.ok)setRows(nextRows);else setNotice(result.message)
    }else result=saveRows(nextRows)
    if(result?.ok||result===true){logActivity('Deleted',config.title,`${config.singular}: ${deleteTarget[config.fields[0][0]]||'record'}`,deleteTarget.farmId||null);setDeleteTarget(null);if(activeViewing?.id===deleteTarget.id)closeViewing()}
  }
  const removeFuelLog=()=>{
    if(!fuelDeleteTarget)return
    const logs=readStore('equipmentFuel',[]).filter(item=>item.id!==fuelDeleteTarget.id)
    const finance=readStore('finance',modules.finance.seed).filter(item=>item.sourceEquipmentFuelId!==fuelDeleteTarget.id)
    const result=writeStoreBatch([['equipmentFuel',logs],['finance',finance]])
    if(!result.ok){setNotice(result.message);return}
    logActivity('Fuel log removed',config.title,`${fuelDeleteTarget.equipment} · ${fuelDeleteTarget.litres} L`,fuelDeleteTarget.farmId||null)
    setFuelDeleteTarget(null);setExtraRevision(value=>value+1)
  }
  const removeMaintenanceLog=()=>{
    if(!maintenanceDeleteTarget)return
    const logs=readStore('equipmentMaintenance',[])
    const remaining=logs.filter(item=>item.id!==maintenanceDeleteTarget.id)
    const finance=readStore('finance',modules.finance.seed).filter(item=>item.sourceEquipmentMaintenanceId!==maintenanceDeleteTarget.id)
    const equipment=readStore('equipment',modules.equipment.seed)
    const assetLogs=logs.filter(item=>item.equipmentId===maintenanceDeleteTarget.equipmentId)
    const latest=assetLogs.sort((a,b)=>String(b.createdAt||b.date||'').localeCompare(String(a.createdAt||a.date||'')))[0]
    const isLatest=latest?.id===maintenanceDeleteTarget.id
    const previous=maintenanceDeleteTarget.previousEquipmentState
    const nextEquipment=isLatest&&previous?equipment.map(item=>item.id===maintenanceDeleteTarget.equipmentId?{...item,lastService:previous.lastService||'',nextService:previous.nextService||'',status:previous.status||'Available'}:item):equipment
    const result=writeStoreBatch([['equipmentMaintenance',remaining],['finance',finance],...(isLatest&&previous?[['equipment',nextEquipment]]:[])])
    if(!result.ok){setNotice(result.message);return}
    logActivity('Maintenance log removed',config.title,`${maintenanceDeleteTarget.equipment} · ${maintenanceDeleteTarget.serviceType}`,maintenanceDeleteTarget.farmId||null)
    setMaintenanceDeleteTarget(null);setExtraRevision(value=>value+1)
  }
  const openWorkflow=(kind='default')=>{
    setWorkflowKind(kind)
    setWorkflowError('')
    if(moduleKey==='inventory')setWorkflowForm({itemId:farmFiltered[0]?.id||'',direction:'Received',quantity:'',date:new Date().toISOString().slice(0,10),note:'',totalCost:''})
    if(moduleKey==='crops')setWorkflowForm({cropId:farmFiltered[0]?.id||'',activityType:'Growth check',date:new Date().toISOString().slice(0,10),details:''})
    if(moduleKey==='employees')setWorkflowForm({employeeId:farmFiltered[0]?.id||'',date:new Date().toISOString().slice(0,10),status:'Present',hours:8,note:''})
    if(moduleKey==='equipment'&&kind==='fuel')setWorkflowForm({equipmentId:farmFiltered[0]?.id||'',date:new Date().toISOString().slice(0,10),litres:'',costPerLitre:'',note:''})
    else if(moduleKey==='equipment')setWorkflowForm({equipmentId:farmFiltered[0]?.id||'',date:new Date().toISOString().slice(0,10),serviceType:'Routine service',cost:0,nextService:'',status:'Completed',notes:''})
    if(moduleKey==='finance')setWorkflowForm({farmId:selectedFarm==='all'?'':selectedFarm,category:'Inputs',month:new Date().toISOString().slice(0,7),amount:'',note:''})
    if(moduleKey==='tasks')setWorkflowForm({taskId:farmFiltered[0]?.id||'',date:new Date().toISOString().slice(0,10),comment:''})
    setWorkflowOpen(true)
  }
  const saveWorkflow=event=>{
    event.preventDefault();setWorkflowError('')
    const date=workflowForm.date||new Date().toISOString().slice(0,10)
    if(moduleKey==='inventory'){
      const item=farmFiltered.find(row=>row.id===workflowForm.itemId);const quantity=Number(workflowForm.quantity);const totalCost=Number(workflowForm.totalCost||0)
      if(!item||!Number.isFinite(quantity)||quantity<=0){setWorkflowError('Choose an item and enter a quantity greater than zero.');return}
      if(!Number.isFinite(totalCost)||totalCost<0){setWorkflowError('Enter a valid non-negative receipt cost.');return}
      const previous=Number(item.quantity||0);const nextQuantity=workflowForm.direction==='Issued'?previous-quantity:previous+quantity
      if(nextQuantity<0){setWorkflowError('The issued quantity cannot exceed the available stock.');return}
      if(workflowForm.direction==='Issued'&&totalCost>0){setWorkflowError('A cost can only be attached to a received stock purchase.');return}
      const financeFarmId=item.farmId||(selectedFarm!=='all'?selectedFarm:null)
      if(workflowForm.direction==='Received'&&totalCost>0&&!financeFarmId){setWorkflowError('Select a specific farm before posting a purchase cost for shared inventory.');return}
      const nextRows=rows.map(row=>row.id===item.id?{...row,quantity:nextQuantity}:row)
      const movements=readStore('stockMovements',[]);const movement={id:uid(),itemId:item.id,item:item.item,farmId:financeFarmId||null,direction:workflowForm.direction,quantity,totalCost,previousQuantity:previous,newQuantity:nextQuantity,date,note:workflowForm.note.trim(),createdAt:new Date().toISOString()}
      const finance=readStore('finance',modules.finance.seed)
      const linkedExpense=workflowForm.direction==='Received'&&totalCost>0?{id:uid(),sourceStockMovementId:movement.id,farmId:financeFarmId,title:`Stock purchase · ${item.item}`,type:'Expense',category:item.category==='Fuel'?'Fuel':'Inputs',amount:totalCost,date,paymentMethod:'Other',reference:`STOCK-${movement.id}`,notes:workflowForm.note.trim()||`Stock receipt of ${quantity} ${item.unit}`} : null
      const result=writeStoreBatch([['inventory',nextRows],['stockMovements',[movement,...movements]],...(linkedExpense?[['finance',[linkedExpense,...finance]]]:[])])
      if(!result.ok){setWorkflowError(result.message);return}setRows(nextRows);logActivity('Stock movement',config.title,`${workflowForm.direction} ${quantity} ${item.unit} · ${item.item}`,movement.farmId)
    }
    if(moduleKey==='crops'){
      const crop=farmFiltered.find(row=>row.id===workflowForm.cropId);if(!crop||!workflowForm.details.trim()){setWorkflowError('Choose a crop and describe the activity.');return}
      const activities=readStore('cropActivities',[]);const activity={id:uid(),cropId:crop.id,crop:crop.crop,farmId:crop.farmId,date,activityType:workflowForm.activityType,details:workflowForm.details.trim(),createdAt:new Date().toISOString()};const result=writeStore('cropActivities',[activity,...activities].slice(0,500));if(!result.ok){setWorkflowError(result.message);return}logActivity('Crop activity',config.title,`${crop.crop} · ${activity.activityType}`,crop.farmId||null)
    }
    if(moduleKey==='employees'){
      const employee=farmFiltered.find(row=>row.id===workflowForm.employeeId);if(!employee){setWorkflowError('Choose an employee.');return}
      const attendance=readStore('attendance',[]);if(attendance.some(row=>row.employeeId===employee.id&&row.date===date)){setWorkflowError('Attendance is already recorded for this employee on this date.');return}
      const entry={id:uid(),employeeId:employee.id,employee:employee.name,farmId:employee.farmId,date,status:workflowForm.status,hours:Number(workflowForm.hours||0),note:workflowForm.note.trim()};const result=writeStore('attendance',[entry,...attendance].slice(0,1000));if(!result.ok){setWorkflowError(result.message);return}logActivity('Attendance recorded',config.title,`${employee.name} · ${entry.status}`,employee.farmId||null)
    }
    if(moduleKey==='equipment'&&workflowKind==='fuel'){
      const asset=farmFiltered.find(row=>row.id===workflowForm.equipmentId);const litres=Number(workflowForm.litres);const rate=Number(workflowForm.costPerLitre);if(!asset||!Number.isFinite(litres)||litres<=0||!Number.isFinite(rate)||rate<=0){setWorkflowError('Choose equipment and enter positive fuel quantity and price.');return}
      const totalCost=Number((litres*rate).toFixed(2));const logs=readStore('equipmentFuel',[]);const entry={id:uid(),equipmentId:asset.id,equipment:asset.name,farmId:asset.farmId,date,litres,costPerLitre:rate,totalCost,note:workflowForm.note.trim(),createdAt:new Date().toISOString()};const finance=readStore('finance',modules.finance.seed);const transaction={id:uid(),sourceEquipmentFuelId:entry.id,farmId:asset.farmId,title:`Fuel · ${asset.name}`,type:'Expense',category:'Fuel',amount:totalCost,date,paymentMethod:'Other',reference:`FUEL-${entry.id}`,notes:workflowForm.note.trim()};const result=writeStoreBatch([['equipmentFuel',[entry,...logs]],['finance',[transaction,...finance]]]);if(!result.ok){setWorkflowError(result.message);return}logActivity('Fuel recorded',config.title,`${asset.name} · ${litres} L`,asset.farmId||null)
    }else if(moduleKey==='equipment'){
      const asset=farmFiltered.find(row=>row.id===workflowForm.equipmentId);if(!asset){setWorkflowError('Choose an equipment item.');return}
      if(workflowForm.cost!==''&&(!Number.isFinite(Number(workflowForm.cost))||Number(workflowForm.cost)<0)){setWorkflowError('Enter a valid service cost.');return}
      const logs=readStore('equipmentMaintenance',[]);const entry={id:uid(),equipmentId:asset.id,equipment:asset.name,farmId:asset.farmId,date,serviceType:workflowForm.serviceType,cost:Number(workflowForm.cost||0),nextService:workflowForm.nextService||'',status:workflowForm.status,notes:workflowForm.notes.trim(),createdAt:new Date().toISOString(),previousEquipmentState:{lastService:asset.lastService||'',nextService:asset.nextService||'',status:asset.status||'Available'}};const nextLogs=[entry,...logs];const nextRows=rows.map(row=>row.id===asset.id?{...row,lastService:date,nextService:entry.nextService||row.nextService,status:entry.status==='Completed'?'Available':'Under maintenance'}:row);const finance=readStore('finance',modules.finance.seed);const linkedExpense=entry.cost>0?{id:uid(),sourceEquipmentMaintenanceId:entry.id,farmId:asset.farmId,title:`Maintenance · ${asset.name}`,type:'Expense',category:'Equipment',amount:entry.cost,date,paymentMethod:'Other',reference:`MAINT-${entry.id}`,notes:entry.notes||entry.serviceType}:null;const result=writeStoreBatch([['equipmentMaintenance',nextLogs],['equipment',nextRows],...(linkedExpense?[['finance',[linkedExpense,...finance]]]:[])]);if(!result.ok){setWorkflowError(result.message);return}setRows(nextRows);logActivity('Maintenance logged',config.title,`${asset.name} · ${entry.serviceType}`,asset.farmId||null)
    }
    if(moduleKey==='finance'){
      const amount=Number(workflowForm.amount);if(!workflowForm.farmId||!workflowForm.month||!Number.isFinite(amount)||amount<=0||(selectedFarm!=='all'&&workflowForm.farmId!==selectedFarm)){
        setWorkflowError('Choose a farm, month and a budget greater than zero.');return}
      const budgets=readStore('budgets',[]);const existing=budgets.find(row=>row.farmId===workflowForm.farmId&&row.month===workflowForm.month&&row.category===workflowForm.category);const entry={id:existing?.id||uid(),farmId:workflowForm.farmId,category:workflowForm.category,month:workflowForm.month,amount,note:workflowForm.note.trim(),updatedAt:new Date().toISOString()};const result=writeStore('budgets',existing?[entry,...budgets.filter(row=>row.id!==existing.id)]:[entry,...budgets]);if(!result.ok){setWorkflowError(result.message);return}logActivity('Budget saved',config.title,`${entry.category} · ${money(amount)}`,entry.farmId)
    }
    if(moduleKey==='tasks'){
      const task=farmFiltered.find(row=>row.id===workflowForm.taskId);if(!task||!workflowForm.comment.trim()){setWorkflowError('Choose a task and write a comment.');return}
      const comments=readStore('taskComments',[]);const entry={id:uid(),taskId:task.id,task:task.title,farmId:task.farmId,date,comment:workflowForm.comment.trim()};const result=writeStore('taskComments',[entry,...comments].slice(0,500));if(!result.ok){setWorkflowError(result.message);return}logActivity('Task comment',config.title,task.title,task.farmId||null)
    }
    setWorkflowOpen(false);setExtraRevision(value=>value+1)
  }
  const workflowLabel={inventory:'Record stock movement',crops:'Log crop activity',employees:'Record attendance',equipment:workflowKind==='fuel'?'Log fuel':'Log maintenance',finance:'Set farm budget',tasks:'Add task comment'}[moduleKey]
  const completeTask=row=>{
    const now=new Date()
    const completed={...row,status:'Completed',completedAt:now.toISOString()}
    const nextTask=buildNextTask(completed,row.id,now)
    const nextRows=rows.map(item=>item.id===row.id?completed:item)
    if(nextTask)nextRows.unshift(nextTask)
    if(saveRows(nextRows)){
      logActivity('Completed',config.title,row.title,row.farmId||null)
      if(nextTask)logActivity('Recurring task created',config.title,`${nextTask.title} · due ${nextTask.due}`,nextTask.farmId||null)
    }
  }
  const refresh=()=>setRows(readStore(moduleKey,config.seed))
  const MetricIcon=config.icon
  const titleField=config.fields.find(field=>!['farmId'].includes(field[0]))?.[0]||'id'

  return <div className="module-v6 page-enter" data-extra-revision={extraRevision}>
    <section className={`module-hero module-hero-${config.accent}`}><div className="module-hero-icon"><MetricIcon size={26}/></div><div className="module-hero-copy"><span className="section-kicker">FARM OPERATIONS <i>/</i> {config.title.toUpperCase()}</span><h1>{config.title}</h1><p>{config.description}</p></div><div className="module-hero-actions"><button className="button button-outline" onClick={()=>exportJson(`smartfarm360-${moduleKey}-backup.json`,{module:moduleKey,exportedAt:new Date().toISOString(),records:rows})}><Download size={15}/> JSON</button>{moduleKey==='equipment'?<><button className="button button-outline" onClick={()=>openWorkflow('maintenance')} disabled={workflowDisabled}><MoreHorizontal size={16}/>Log maintenance</button><button className="button button-outline" onClick={()=>openWorkflow('fuel')} disabled={workflowDisabled}><MoreHorizontal size={16}/>Log fuel</button></>:workflowLabel&&<button className="button button-outline" onClick={openWorkflow} disabled={workflowDisabled}><MoreHorizontal size={16}/>{workflowLabel}</button>}<button className="button button-primary" onClick={openNew}><Plus size={16}/> Add {config.singular}</button></div></section>
    <div className="module-context-row"><span><span className="context-dot"/> Viewing <b>{selectedFarm==='all'?'all farms':farm?.name||'all farms'}</b></span>{moduleKey!=='farms'&&<span className="context-hint">{selectedFarm==='all'?'Farm relationships are stored by ID.':'Shared stock is included where applicable.'}</span>}</div>
    <section className="module-metrics-grid">{metricsFor(moduleKey,farmFiltered,areaUnit).map((metric,index)=><Metric key={metric.label} {...metric} index={index}/>)}</section>
    {moduleKey==='inventory'&&<section className="workflow-history-panel"><div className="workflow-history-heading"><div><span className="section-kicker">STOCK CONTROL</span><h2>Recent stock movements</h2><p>Every receipt and issue updates the available quantity.</p></div><button className="button button-outline button-small" onClick={openWorkflow} disabled={workflowDisabled}>Record movement</button></div>{stockMovementRows.slice(0,5).map(row=><div className="workflow-history-row" key={row.id}><span className={`movement-pill ${row.direction==='Issued'?'movement-out':'movement-in'}`}>{row.direction}</span><b>{row.item}</b><span>{row.quantity} · {safeDate(row.date)}</span><small>{row.previousQuantity} → {row.newQuantity}</small></div>)}{!stockMovementRows.length&&<div className="workflow-empty">No stock movements recorded yet.</div>}</section>}
    {moduleKey==='crops'&&<section className="workflow-history-panel"><div className="workflow-history-heading"><div><span className="section-kicker">CROP JOURNAL</span><h2>Recent field activities</h2><p>Keep observations and crop work connected to a crop record.</p></div><button className="button button-outline button-small" onClick={openWorkflow} disabled={workflowDisabled}>Log activity</button></div>{cropActivityRows.slice(0,5).map(row=><div className="workflow-history-row" key={row.id}><span className="movement-pill movement-in">{row.activityType}</span><b>{row.crop}</b><span>{safeDate(row.date)}</span><small>{row.details}</small></div>)}{!cropActivityRows.length&&<div className="workflow-empty">No crop activities recorded yet.</div>}</section>}
    {moduleKey==='employees'&&<section className="workflow-history-panel"><div className="workflow-history-heading"><div><span className="section-kicker">PEOPLE & ATTENDANCE</span><h2>Recent attendance</h2><p>Attendance is recorded by the farmer; employees do not need app accounts.</p></div><button className="button button-outline button-small" onClick={openWorkflow} disabled={workflowDisabled}>Record attendance</button></div>{attendanceRows.slice(0,6).map(row=><div className="workflow-history-row" key={row.id}><span className={`movement-pill ${row.status==='Present'?'movement-in':'movement-out'}`}>{row.status}</span><b>{row.employee}</b><span>{safeDate(row.date)}</span><small>{row.hours||0} hours · {row.note||'—'}</small></div>)}{!attendanceRows.length&&<div className="workflow-empty">No attendance has been recorded yet.</div>}</section>}
    {moduleKey==='equipment'&&<section className="workflow-history-panel"><div className="workflow-history-heading"><div><span className="section-kicker">ASSET CARE</span><h2>Maintenance history</h2><p>Track servicing and keep upcoming maintenance visible.</p></div><button className="button button-outline button-small" onClick={openWorkflow} disabled={workflowDisabled}>Log maintenance</button></div>{maintenanceRows.slice(0,5).map(row=><div className="workflow-history-row" key={row.id}><span className={`movement-pill ${row.status==='Completed'?'movement-in':'movement-out'}`}>{row.status}</span><b>{row.equipment}</b><span>{safeDate(row.date)}</span><small>{row.serviceType} · {money(row.cost)}</small><button className="icon-action danger" onClick={()=>setMaintenanceDeleteTarget(row)} aria-label={`Remove maintenance log for ${row.equipment}`} title="Remove maintenance log"><Trash2 size={14}/></button></div>)}{!maintenanceRows.length&&<div className="workflow-empty">No maintenance records yet.</div>}</section>}
    {moduleKey==='equipment'&&<section className="workflow-history-panel"><div className="workflow-history-heading"><div><span className="section-kicker">FUEL & RUNNING COSTS</span><h2>Recent fuel logs</h2><p>Track litres used and automatically include recorded fuel costs in Finance.</p></div><button className="button button-outline button-small" onClick={()=>openWorkflow('fuel')} disabled={workflowDisabled}>Log fuel</button></div>{fuelRows.slice(0,5).map(row=><div className="workflow-history-row" key={row.id}><span className="movement-pill movement-out">FUEL</span><b>{row.equipment}</b><span>{row.litres} L · {safeDate(row.date)}</span><small>{money(row.totalCost)}</small><button className="icon-action danger" onClick={()=>setFuelDeleteTarget(row)} aria-label={`Remove fuel log for ${row.equipment}`} title="Remove fuel log"><Trash2 size={14}/></button></div>)}{!fuelRows.length&&<div className="workflow-empty">No fuel entries yet. Record usage to track equipment running costs.</div>}</section>}
    {moduleKey==='finance'&&<section className="workflow-history-panel"><div className="workflow-history-heading"><div><span className="section-kicker">PLAN YOUR SPEND</span><h2>Monthly farm budgets</h2><p>Compare budgets with recorded expenses by farm and category.</p></div><button className="button button-outline button-small" onClick={openWorkflow} disabled={workflowDisabled}>Set budget</button></div>{budgetRows.slice(0,5).map(row=>{const spent=rows.filter(item=>item.farmId===row.farmId&&item.type==='Expense'&&item.category===row.category&&String(item.date||'').slice(0,7)===row.month).reduce((sum,item)=>sum+Number(item.amount||0),0);const percent=Math.min(100,row.amount?spent/row.amount*100:0);return <div className="budget-row-v6" key={row.id}><div><b>{row.category}</b><small>{row.month} · {money(spent)} of {money(row.amount)}</small></div><div className="budget-progress"><i style={{width:`${percent}%`}}/></div><span>{Math.round(percent)}%</span></div>})}{!budgetRows.length&&<div className="workflow-empty">No budgets set yet. Create a monthly budget to compare planned and recorded expenses.</div>}</section>}
    {moduleKey==='tasks'&&<section className="workflow-history-panel"><div className="workflow-history-heading"><div><span className="section-kicker">TASK NOTES</span><h2>Recent task comments</h2><p>Keep operational context attached to the task it belongs to.</p></div><button className="button button-outline button-small" onClick={openWorkflow} disabled={workflowDisabled}>Add comment</button></div>{taskCommentRows.slice(0,5).map(row=><div className="workflow-history-row" key={row.id}><span className="movement-pill movement-in">NOTE</span><b>{row.task}</b><span>{safeDate(row.date)}</span><small>{row.comment}</small></div>)}{!taskCommentRows.length&&<div className="workflow-empty">No task comments added yet.</div>}</section>}
    {moduleKey==='farms'&&<section className="farm-cards-grid">{farmFiltered.map((item,index)=><article className="farm-card-v6" key={item.id}><div className={`farm-card-image farm-image-${index%3}`}/><div className="farm-card-content"><div className="farm-card-top"><span className="section-kicker">FARM / {String(item.farmCode||item.id).toUpperCase()}</span><span className={`status-chip ${statusClass(item.status)}`}>{item.status}</span></div><h3>{item.name}</h3><p>{item.location}</p><div className="farm-card-data"><span><b>{formatArea(item.acres,areaUnit).split(' ')[0]}</b><small>{areaUnit==='Hectares'?'HECTARES':'ACRES'}</small></span><span><b>{item.soil||'—'}</b><small>SOIL TYPE</small></span><span><b>{item.waterSource||'—'}</b><small>WATER</small></span></div><div className="farm-card-actions"><button className="button button-outline" onClick={()=>setViewing(item)}><Eye size={15}/> Details</button><button className="button button-quiet" onClick={()=>openEdit(item)}><Pencil size={15}/> Edit</button><button className="icon-action danger" onClick={()=>requestDelete(item)} aria-label={`Delete ${item.name}`}><Trash2 size={16}/></button></div></div></article>)}</section>}
    {notice&&<div className="form-alert error module-alert" role="alert"><span>{notice}</span><button onClick={()=>setNotice('')} aria-label="Dismiss message"><X size={15}/></button></div>}
    <section className="records-panel-v6"><div className="records-panel-head"><div><span className="section-kicker">YOUR RECORDS</span><h2>{moduleKey==='farms'?'Farm register':`${config.title} register`}</h2><p>{visible.length} of {farmFiltered.length} records currently shown</p></div><div className="records-export-actions"><button className="button button-outline button-small" onClick={()=>downloadCsv(`smartfarm360-${moduleKey}.csv`,visible.map(row=>({...row,farmId:farms.find(item=>item.id===row.farmId)?.name||row.farm||'',fieldId:fields.find(item=>item.id===row.fieldId)?.name||row.fieldName||''})),config.columns)}><Download size={14}/> Export CSV</button><button className="icon-action" onClick={refresh} title="Refresh records"><ArrowDownUp size={16}/></button></div></div>
      <div className="records-toolbar"><label className="records-search"><Search size={17}/><input value={search} onChange={event=>setSearch(event.target.value)} placeholder={`Search ${config.title.toLowerCase()}…`} aria-label={`Search ${config.title}`}/>{search&&<button onClick={()=>setSearch('')} aria-label="Clear search"><X size={14}/></button>}</label><label className="records-filter"><Filter size={15}/><select value={status} onChange={event=>setStatus(event.target.value)} aria-label="Filter by status"><option value="All">All statuses</option>{(moduleKey==='inventory'?['Low stock',...states]:states).map(option=><option key={option} value={option}>{option}</option>)}</select></label>{categories.length>1&&<label className="records-filter"><SlidersHorizontal size={15}/><select value={category} onChange={event=>setCategory(event.target.value)} aria-label="Filter by category"><option value="All">All categories</option>{categories.map(option=><option key={option}>{option}</option>)}</select></label>}<label className="records-filter sort-filter"><ArrowDownUp size={15}/><select value={sort} onChange={event=>setSort(event.target.value)} aria-label="Sort records"><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="name">Name A–Z</option></select></label></div>
      {visible.length===0?<EmptyState/>:<><div className="records-table-wrap"><table className="records-table"><thead><tr>{config.columns.map(column=><th key={column}>{['area','acres'].includes(column)?(areaUnit==='Hectares'?'Area (ha)':'Area (acres)'):human(column)}</th>)}<th className="actions-heading">Actions</th></tr></thead><tbody>{visible.map(row=><tr key={row.id}>{config.columns.map(column=><td key={column}>{['status','stage','priority','type','paymentStatus'].includes(column)?<span className={`status-chip ${statusClass(row[column])}`}>{row[column]||'—'}</span>:column==='farmId'?farms.find(item=>item.id===row.farmId)?.name||'—':column==='fieldId'?fields.find(item=>item.id===row.fieldId)?.name||row.fieldName||'—':column==='plannedWater'||column==='water'?`${Number(row[column]||0).toLocaleString('en-IN')} L`:column==='amount'||column==='unitCost'||column==='dailyWage'||column==='rate'?money(row[column]):dateKeys.includes(column)?safeDate(row[column])||'—':column==='quantity'&&moduleKey==='inventory'?<span className={Number(row.quantity)<=Number(row.reorder)?'low-quantity':''}>{Number(row.quantity).toLocaleString('en-IN')} {row.unit}</span>:column==='acres'||column==='area'?formatArea(row[column],areaUnit):row[column]??'—'}</td>)}<td><div className="record-row-actions">{moduleKey==='tasks'&&row.status!=='Completed'&&<button className="icon-action" onClick={()=>completeTask(row)} title="Mark completed" aria-label="Mark task completed"><Check size={15}/></button>}<button className="icon-action" onClick={()=>setViewing(row)} title="View record" aria-label="View record"><Eye size={15}/></button><button className="icon-action" onClick={()=>openEdit(row)} title="Edit record" aria-label="Edit record"><Pencil size={15}/></button><button className="icon-action danger" onClick={()=>requestDelete(row)} title="Delete record" aria-label="Delete record"><Trash2 size={15}/></button></div></td></tr>)}</tbody></table></div><div className="records-mobile-list">{visible.map(row=><article className="record-mobile-card" key={row.id}><div><b>{row[titleField]||'Record'}</b><small>{row.farm||farms.find(item=>item.id===row.farmId)?.name||'Shared workspace'}</small></div><span className={`status-chip ${statusClass(row.status||row.stage||row.paymentStatus)}`}>{row.status||row.stage||row.paymentStatus||'Recorded'}</span><div className="record-mobile-actions"><button className="icon-action" onClick={()=>setViewing(row)} aria-label="View"><Eye size={15}/></button><button className="icon-action" onClick={()=>openEdit(row)} aria-label="Edit"><Pencil size={15}/></button><button className="icon-action danger" onClick={()=>requestDelete(row)} aria-label="Delete"><Trash2 size={15}/></button></div></article>)}</div></>}
      <div className="records-footnote">Saved in this browser workspace <span>{visible.length} visible / {farmFiltered.length} total</span></div>
    </section>

    {workflowOpen&&<Modal title={moduleKey==='equipment'&&workflowKind==='fuel'?'Log fuel usage':workflowLabel} onClose={()=>setWorkflowOpen(false)}><form className="form-v6" onSubmit={saveWorkflow}><div className="form-grid-v6">
      {moduleKey==='inventory'&&<><label className="field-v6"><span>Stock item</span><select value={workflowForm.itemId||''} onChange={e=>setWorkflowForm(v=>({...v,itemId:e.target.value}))} required>{farmFiltered.map(row=><option key={row.id} value={row.id}>{row.item} · {row.quantity} {row.unit}</option>)}</select></label><label className="field-v6"><span>Movement</span><select value={workflowForm.direction} onChange={e=>setWorkflowForm(v=>({...v,direction:e.target.value}))}><option>Received</option><option>Issued</option></select></label><label className="field-v6"><span>Quantity</span><input type="number" min="0.01" step="any" value={workflowForm.quantity} onChange={e=>setWorkflowForm(v=>({...v,quantity:e.target.value}))} required/></label><label className="field-v6"><span>Date</span><input type="date" value={workflowForm.date} onChange={e=>setWorkflowForm(v=>({...v,date:e.target.value}))} required/></label><label className="field-v6"><span>Actual purchase cost ({currencySymbol()}) · optional</span><input type="number" min="0" step="any" value={workflowForm.totalCost} onChange={e=>setWorkflowForm(v=>({...v,totalCost:e.target.value}))} disabled={workflowForm.direction==='Issued'}/></label><label className="field-v6 field-span-2"><span>Reference / note</span><input value={workflowForm.note} onChange={e=>setWorkflowForm(v=>({...v,note:e.target.value}))}/></label></>}
      {moduleKey==='crops'&&<><label className="field-v6"><span>Crop record</span><select value={workflowForm.cropId||''} onChange={e=>setWorkflowForm(v=>({...v,cropId:e.target.value}))} required>{farmFiltered.map(row=><option key={row.id} value={row.id}>{row.crop} · {row.fieldName}</option>)}</select></label><label className="field-v6"><span>Activity type</span><select value={workflowForm.activityType} onChange={e=>setWorkflowForm(v=>({...v,activityType:e.target.value}))}>{['Growth check','Irrigation','Fertilising','Pest inspection','Disease treatment','Weeding','Other'].map(value=><option key={value}>{value}</option>)}</select></label><label className="field-v6"><span>Date</span><input type="date" value={workflowForm.date} onChange={e=>setWorkflowForm(v=>({...v,date:e.target.value}))}/></label><label className="field-v6 field-span-2"><span>Activity notes</span><textarea rows="3" value={workflowForm.details} onChange={e=>setWorkflowForm(v=>({...v,details:e.target.value}))} required/></label></>}
      {moduleKey==='employees'&&<><label className="field-v6"><span>Employee</span><select value={workflowForm.employeeId||''} onChange={e=>setWorkflowForm(v=>({...v,employeeId:e.target.value}))} required>{farmFiltered.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}</select></label><label className="field-v6"><span>Attendance</span><select value={workflowForm.status} onChange={e=>setWorkflowForm(v=>({...v,status:e.target.value}))}>{['Present','Absent','Leave','Half-day'].map(value=><option key={value}>{value}</option>)}</select></label><label className="field-v6"><span>Date</span><input type="date" value={workflowForm.date} onChange={e=>setWorkflowForm(v=>({...v,date:e.target.value}))}/></label><label className="field-v6"><span>Hours worked</span><input type="number" min="0" max="24" step="0.5" value={workflowForm.hours} onChange={e=>setWorkflowForm(v=>({...v,hours:e.target.value}))}/></label><label className="field-v6 field-span-2"><span>Note</span><input value={workflowForm.note} onChange={e=>setWorkflowForm(v=>({...v,note:e.target.value}))}/></label></>}
      {moduleKey==='equipment'&&workflowKind==='fuel'&&<><label className="field-v6"><span>Equipment</span><select value={workflowForm.equipmentId||''} onChange={e=>setWorkflowForm(v=>({...v,equipmentId:e.target.value}))} required>{farmFiltered.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}</select></label><label className="field-v6"><span>Date</span><input type="date" value={workflowForm.date} onChange={e=>setWorkflowForm(v=>({...v,date:e.target.value}))} required/></label><label className="field-v6"><span>Fuel used (litres)</span><input type="number" min="0.01" step="any" value={workflowForm.litres} onChange={e=>setWorkflowForm(v=>({...v,litres:e.target.value}))} required/></label><label className="field-v6"><span>Cost per litre ({currencySymbol()})</span><input type="number" min="0.01" step="any" value={workflowForm.costPerLitre} onChange={e=>setWorkflowForm(v=>({...v,costPerLitre:e.target.value}))} required/></label><label className="field-v6 field-span-2"><span>Note</span><textarea rows="2" value={workflowForm.note} onChange={e=>setWorkflowForm(v=>({...v,note:e.target.value}))}/></label></>}
      {moduleKey==='equipment'&&workflowKind!=='fuel'&&<><label className="field-v6"><span>Equipment</span><select value={workflowForm.equipmentId||''} onChange={e=>setWorkflowForm(v=>({...v,equipmentId:e.target.value}))}>{farmFiltered.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}</select></label><label className="field-v6"><span>Service type</span><select value={workflowForm.serviceType} onChange={e=>setWorkflowForm(v=>({...v,serviceType:e.target.value}))}>{['Routine service','Repair','Inspection','Parts replacement','Other'].map(value=><option key={value}>{value}</option>)}</select></label><label className="field-v6"><span>Service date</span><input type="date" value={workflowForm.date} onChange={e=>setWorkflowForm(v=>({...v,date:e.target.value}))}/></label><label className="field-v6"><span>Service cost ({currencySymbol()})</span><input type="number" min="0" step="any" value={workflowForm.cost} onChange={e=>setWorkflowForm(v=>({...v,cost:e.target.value}))}/></label><label className="field-v6"><span>Next service date</span><input type="date" value={workflowForm.nextService} onChange={e=>setWorkflowForm(v=>({...v,nextService:e.target.value}))}/></label><label className="field-v6"><span>Service status</span><select value={workflowForm.status} onChange={e=>setWorkflowForm(v=>({...v,status:e.target.value}))}><option>Completed</option><option>In progress</option></select></label><label className="field-v6 field-span-2"><span>Notes</span><textarea rows="2" value={workflowForm.notes} onChange={e=>setWorkflowForm(v=>({...v,notes:e.target.value}))}/></label></>}
      {moduleKey==='finance'&&<><label className="field-v6"><span>Farm</span><select value={workflowForm.farmId||''} onChange={e=>setWorkflowForm(v=>({...v,farmId:e.target.value}))} required>{farms.filter(row=>selectedFarm==='all'||row.id===selectedFarm).map(row=><option key={row.id} value={row.id}>{row.name}</option>)}</select></label><label className="field-v6"><span>Expense category</span><select value={workflowForm.category} onChange={e=>setWorkflowForm(v=>({...v,category:e.target.value}))}>{['Inputs','Labour','Fuel','Equipment','Irrigation','Transport','Other'].map(value=><option key={value}>{value}</option>)}</select></label><label className="field-v6"><span>Month</span><input type="month" value={workflowForm.month} onChange={e=>setWorkflowForm(v=>({...v,month:e.target.value}))} required/></label><label className="field-v6"><span>Budget amount ({currencySymbol()})</span><input type="number" min="0.01" step="any" value={workflowForm.amount} onChange={e=>setWorkflowForm(v=>({...v,amount:e.target.value}))} required/></label><label className="field-v6 field-span-2"><span>Note</span><input value={workflowForm.note} onChange={e=>setWorkflowForm(v=>({...v,note:e.target.value}))}/></label></>}
      {moduleKey==='tasks'&&<><label className="field-v6"><span>Task</span><select value={workflowForm.taskId||''} onChange={e=>setWorkflowForm(v=>({...v,taskId:e.target.value}))} required>{farmFiltered.map(row=><option key={row.id} value={row.id}>{row.title}</option>)}</select></label><label className="field-v6"><span>Date</span><input type="date" value={workflowForm.date} onChange={e=>setWorkflowForm(v=>({...v,date:e.target.value}))}/></label><label className="field-v6 field-span-2"><span>Comment / update</span><textarea rows="3" value={workflowForm.comment} onChange={e=>setWorkflowForm(v=>({...v,comment:e.target.value}))} required/></label></>}
    </div>{workflowError&&<div className="form-alert error" role="alert">{workflowError}</div>}<div className="modal-footer-v6"><button type="button" className="button button-outline" onClick={()=>setWorkflowOpen(false)}>Cancel</button><button type="submit" className="button button-primary"><Check size={16}/> Save {moduleKey==='inventory'?'movement':moduleKey==='equipment'&&workflowKind==='fuel'?'fuel log':'entry'}</button></div></form></Modal>}
    {editing!==null&&<Modal title={`${editing==='new'?'Add':'Edit'} ${config.singular}`} onClose={()=>setEditing(null)}><form className="form-v6" onSubmit={save}><div className="form-grid-v6">{config.fields.map(field=><FieldControl key={field[0]} field={field} value={form[field[0]]??''} farms={formFarmOptions} fields={fields} employees={employees} currentFarmId={form.farmId} unit={areaUnit} onChange={(key,value)=>setForm(old=>key==='farmId'?({...old,farmId:value,fieldId:'',assignedEmployeeId:''}):({...old,[key]:value}))}/>)}</div>{notice&&<div className="form-alert error" role="alert">{notice}</div>}<div className="modal-footer-v6"><button type="button" className="button button-outline" onClick={()=>setEditing(null)}>Cancel</button><button type="submit" className="button button-primary"><Check size={16}/> Save record</button></div></form></Modal>}
    {activeViewing&&<Modal title={`${config.singular} details`} onClose={closeViewing}><div className="detail-list-v6">{config.columns.map(column=><div key={column}><span>{['area','acres'].includes(column)?(areaUnit==='Hectares'?'Area (ha)':'Area (acres)'):human(column)}</span><b>{column==='amount'||column==='unitCost'||column==='dailyWage'||column==='rate'?money(activeViewing[column]):column==='acres'||column==='area'?formatArea(activeViewing[column],areaUnit):column==='farmId'?farms.find(item=>item.id===activeViewing.farmId)?.name||'—':column==='fieldId'?fields.find(item=>item.id===activeViewing.fieldId)?.name||activeViewing.fieldName||'—':dateKeys.includes(column)?safeDate(activeViewing[column])||'—':activeViewing[column]??'—'}</b></div>)}{activeViewing.farmId&&<div><span>Linked farm</span><b>{farms.find(item=>item.id===activeViewing.farmId)?.name||'Unknown farm'}</b></div>}</div><div className="modal-footer-v6"><button className="button button-outline" onClick={closeViewing}>Close</button><button className="button button-primary" onClick={()=>{openEdit(activeViewing);closeViewing()}}><Pencil size={15}/> Edit record</button></div></Modal>}
    {fuelDeleteTarget&&<ConfirmDialog title="Remove this fuel log?" message="The linked fuel expense will also be removed from Finance so the same cost is not left behind." confirmLabel="Remove fuel log" danger onCancel={()=>setFuelDeleteTarget(null)} onConfirm={removeFuelLog}/>}
    {maintenanceDeleteTarget&&<ConfirmDialog title="Remove this maintenance log?" message="The linked maintenance expense will also be removed from Finance. The equipment service fields will be restored when this is its most recent log." confirmLabel="Remove maintenance log" danger onCancel={()=>setMaintenanceDeleteTarget(null)} onConfirm={removeMaintenanceLog}/>}
    {deleteTarget&&<ConfirmDialog title={`Delete ${config.singular}?`} message={moduleKey==='farms'?'This farm can only be deleted when no records depend on it. The record will be removed from this browser workspace.':'This record will be removed from this browser workspace. Export a backup first if you may need it later.'} confirmLabel="Delete record" danger onCancel={()=>setDeleteTarget(null)} onConfirm={remove}/>}
  </div>
}
