import { useEffect, useState } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowUpRight, ArrowRight, Sprout, MapPinned, Wallet, Users, Package, Droplets, ClipboardCheck, Plus, Download, Check, Sun, Wind, CloudRain, CircleAlert, Leaf, CalendarDays } from 'lucide-react'
import { Link } from 'react-router-dom'
import { readStore, matchesFarm, exportJson, workspaceBackup } from '../lib/storage'
import { modules, initialWeather } from './config'
import { formatArea, formatMoney } from '../lib/formatters'

const money = value => formatMoney(value)
const todayLabel = new Intl.DateTimeFormat('en-IN',{weekday:'long',day:'numeric',month:'long'}).format(new Date())
const getRange = (period, now = new Date()) => {
  if (period === 'This year') return { start:new Date(now.getFullYear(),0,1), end:new Date(now.getFullYear(),11,1) }
  const length = period === 'Last 6 months' ? 6 : 4
  return { start:new Date(now.getFullYear(),now.getMonth()-(length-1),1), end:new Date(now.getFullYear(),now.getMonth(),1) }
}

export default function Dashboard() {
  const [, refresh] = useState(0)
  const [period, setPeriod] = useState('This year')
  useEffect(()=>{const sync=()=>refresh(v=>v+1);window.addEventListener('smartfarm:store',sync);return()=>window.removeEventListener('smartfarm:store',sync)},[])

  const user = readStore('authUser',{name:'Farmer'})
  const profile = readStore('profile',{})
  const farmsAll = readStore('farms',modules.farms.seed)
  const selectedId = readStore('selectedFarm','all')
  const selectedFarm = farmsAll.find(farm=>farm.id===selectedId)
  const farmFilter = selectedFarm ? selectedFarm.id : 'all'
  const farms = farmFilter==='all' ? farmsAll : farmsAll.filter(farm=>farm.id===farmFilter)
  const rows = Object.fromEntries(Object.keys(modules).map(key=>[key,readStore(key,modules[key].seed)]))
  const scoped = key => {
    if (farmFilter==='all' || key==='farms') return key==='farms' ? farms : rows[key]
    if (key==='inventory') return rows.inventory.filter(row=>row.farmId===farmFilter || !row.farmId)
    return rows[key].filter(row=>matchesFarm(row,selectedFarm))
  }
  const crops = scoped('crops')
  const inventory = scoped('inventory')
  const employees = scoped('employees')
  const tasks = scoped('tasks')
  const finance = scoped('finance')
  const totalAcres = farms.reduce((sum,farm)=>sum+Number(farm.acres||0),0)
  const income = finance.filter(row=>row.type==='Income').reduce((sum,row)=>sum+Number(row.amount||0),0)
  const expense = finance.filter(row=>row.type==='Expense').reduce((sum,row)=>sum+Number(row.amount||0),0)
  const lowStock = inventory.filter(row=>Number(row.quantity||0)<=Number(row.reorder||0))
  const openTasks = tasks.filter(row=>row.status!=='Completed')
  const activeCrops = crops.filter(row=>row.status !== 'Completed')
  const harvestReady = activeCrops.filter(row=>row.stage==='Harvest ready')
  const farmTitle = farmFilter==='all' ? 'All farms' : selectedFarm?.name || 'Selected farm'

  const chartData = (()=>{
    const now = new Date()
    const {start,end} = getRange(period,now)
    const count = Math.max(1,(end.getFullYear()-start.getFullYear())*12+end.getMonth()-start.getMonth()+1)
    return Array.from({length:count},(_,index)=>{
      const date = new Date(start.getFullYear(),start.getMonth()+index,1)
      const key = `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`
      const monthRows = finance.filter(row=>String(row.date||'').slice(0,7)===key)
      return {month:date.toLocaleDateString('en-IN',{month:'short'}),income:monthRows.filter(row=>row.type==='Income').reduce((sum,row)=>sum+Number(row.amount||0),0),expense:monthRows.filter(row=>row.type==='Expense').reduce((sum,row)=>sum+Number(row.amount||0),0)}
    })
  })()

  const activity = readStore('activity',[]).filter(row=>farmFilter==='all'||row.farmId===farmFilter).slice(0,5)
  const quickAlerts = [
    ...lowStock.map(row=>({type:'amber',icon:Package,title:`${row.item} is running low`,detail:`${row.quantity} ${row.unit} left · reorder at ${row.reorder}`,path:'/inventory'})),
    ...openTasks.filter(row=>row.priority==='High').map(row=>({type:'coral',icon:ClipboardCheck,title:row.title,detail:`High priority · due ${row.due||'date not set'}`,path:'/tasks'})),
    ...harvestReady.map(row=>({type:'green',icon:Sprout,title:`${row.crop} is harvest ready`,detail:`${row.fieldName||'Field not specified'} · ${formatArea(row.area)}`,path:'/crops'})),
  ].slice(0,4)

  const metrics = [
    {label:'Total farmland',value:formatArea(totalAcres),meta:`${farms.length} registered ${farms.length===1?'farm':'farms'}`,icon:MapPinned,tone:'moss',path:'/farms'},
    {label:'Active crop records',value:activeCrops.length,meta:`${harvestReady.length} ready for harvest`,icon:Sprout,tone:'leaf',path:'/crops'},
    {label:'Recorded income',value:money(income),meta:`Net ${money(income-expense)}`,icon:Wallet,tone:'amber',path:'/finance'},
    {label:'People on record',value:employees.length,meta:`${employees.filter(row=>row.status==='Active').length} marked active`,icon:Users,tone:'blue',path:'/employees'},
  ]
  const firstName = (profile.owner||user.name||'Farmer').trim().split(/\s+/)[0]

  return <div className="dashboard-v6 page-enter">
    <section className="dashboard-intro"><div><div className="section-kicker">{todayLabel.toUpperCase()} <span className="kicker-separator">/</span> FARM OVERVIEW</div><h1>Good morning, {firstName}. <span aria-hidden="true"><Sprout size={18}/></span></h1><p>Here is the picture across <b>{farmTitle.toLowerCase()}</b>. A little clarity for the work ahead.</p></div><div className="intro-actions"><button className="button button-outline" onClick={()=>exportJson(`smartfarm360-backup-${new Date().toISOString().slice(0,10)}.json`,workspaceBackup())}><Download size={16}/> Export backup</button><Link to="/farms" className="button button-primary"><Plus size={16}/> Add a farm</Link></div></section>

    <section className="weather-banner"><div className="weather-main-icon"><Sun size={28}/></div><div className="weather-summary"><small>LOCAL WEATHER · SAMPLE CONDITIONS</small><b>{initialWeather.temperature}° <span>{initialWeather.condition}</span></b><p>{readStore('weatherLocation',profile.location||initialWeather.location)} · Illustrative demo data</p></div><div className="weather-stat"><Wind size={17}/><span><small>Wind</small><b>{initialWeather.wind} km/h</b></span></div><div className="weather-stat"><Droplets size={17}/><span><small>Humidity</small><b>{initialWeather.humidity}%</b></span></div><div className="weather-stat"><CloudRain size={17}/><span><small>Rain chance</small><b>{initialWeather.rain}%</b></span></div><Link to="/weather" className="weather-arrow" aria-label="Open weather page"><ArrowUpRight size={19}/></Link></section>

    <section className="metric-grid-v6">{metrics.map(metric=>{const Icon=metric.icon;return <Link className="metric-card-v6" to={metric.path} key={metric.label}><div className="metric-card-top"><span>{metric.label}</span><i className={`metric-icon ${metric.tone}`}><Icon size={19}/></i></div><strong>{metric.value}</strong><small>{metric.meta}</small><span className="metric-card-arrow"><ArrowUpRight size={15}/></span></Link>})}</section>

    <div className="dashboard-main-grid"><section className="panel-v6 finance-panel"><div className="panel-v6-heading"><div><span className="section-kicker">MONEY MOVING THROUGH THE FARM</span><h2>Income & expenses</h2><p>Recorded finance transactions · {farmTitle}</p></div><select className="select-v6" value={period} onChange={event=>setPeriod(event.target.value)} aria-label="Chart date range"><option>This year</option><option>Last 6 months</option><option>Last 4 months</option></select></div><div className="finance-summary"><div><small>Income</small><b>{money(income)}</b></div><div><small>Expenses</small><b>{money(expense)}</b></div><div><small>Net position</small><b className={income-expense>=0?'value-positive':'value-negative'}>{money(income-expense)}</b></div></div><div className="dashboard-chart" role="img" aria-label={`Monthly income and expense chart for ${farmTitle}`}><ResponsiveContainer width="100%" height="100%"><AreaChart data={chartData} margin={{top:8,right:8,left:-18,bottom:0}}><defs><linearGradient id="incomeFillV6" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#467b56" stopOpacity={.23}/><stop offset="100%" stopColor="#467b56" stopOpacity={0}/></linearGradient><linearGradient id="expenseFillV6" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#c08c45" stopOpacity={.18}/><stop offset="100%" stopColor="#c08c45" stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="#edf0e8" vertical={false}/><XAxis dataKey="month" axisLine={false} tickLine={false} tick={{fontSize:11,fill:'#8a9588'}}/><YAxis axisLine={false} tickLine={false} tick={{fontSize:10,fill:'#8a9588'}} tickFormatter={value=>value>=1000?`${Math.round(value/1000)}k`:value}/><Tooltip formatter={value=>money(value)} contentStyle={{border:'1px solid #e7e9e0',borderRadius:12,fontSize:12,boxShadow:'0 12px 35px #253a2414'}}/><Area dataKey="income" name="Income" type="monotone" stroke="#4d8059" strokeWidth={2.6} fill="url(#incomeFillV6)"/><Area dataKey="expense" name="Expenses" type="monotone" stroke="#c08c45" strokeWidth={2.3} fill="url(#expenseFillV6)"/></AreaChart></ResponsiveContainer></div><div className="chart-foot"><span><i className="legend-dot income-dot"/> Income</span><span><i className="legend-dot expense-dot"/> Expenses</span><Link to="/finance">View finance <ArrowRight size={14}/></Link></div></section>

      <section className="panel-v6 farm-panel"><div className="panel-v6-heading"><div><span className="section-kicker">LAND & LOCATION</span><h2>{farmFilter==='all'?'Your farms':selectedFarm?.name}</h2><p>{farmFilter==='all'?'A quick look at your registered land.':`${selectedFarm?.location||'Farm location'} · ${formatArea(selectedFarm?.acres||0)}`}</p></div><Link to="/farms" className="panel-icon-link" aria-label="Manage farms"><ArrowUpRight size={18}/></Link></div><div className="farm-list-v6">{farms.slice(0,4).map((farm,index)=><Link to="/farms" className="farm-row-v6" key={farm.id}><span className={`farm-illustration farm-illustration-${index%3}`}><Sprout size={19}/></span><span className="farm-row-copy"><b>{farm.name}</b><small>{farm.location} · {formatArea(farm.acres)}</small></span><span className={`status-chip ${farm.status==='Healthy'?'status-good':farm.status==='Needs attention'?'status-warn':'status-muted'}`}>{farm.status}</span><ArrowUpRight size={14}/></Link>)}</div><Link className="panel-bottom-link" to="/farms">Open farm register <ArrowRight size={15}/></Link></section></div>

    <div className="dashboard-bottom-grid"><section className="panel-v6 activity-panel"><div className="panel-v6-heading"><div><span className="section-kicker">THE LATEST</span><h2>Recent activity</h2><p>Changes saved in this browser workspace.</p></div><Link to="/reports" className="text-link">Full history <ArrowRight size={14}/></Link></div>{activity.length?<div className="activity-list-v6">{activity.slice(0,5).map(item=><div className="activity-item-v6" key={item.id}><span className="activity-icon-v6"><Leaf size={16}/></span><span className="activity-copy-v6"><b>{item.action} · {item.module}</b><small>{item.detail}</small></span><time>{new Date(item.at).toLocaleDateString('en-IN',{day:'numeric',month:'short'})}</time></div>)}</div>:<div className="inline-empty"><span><CalendarDays size={18}/></span><b>Your activity will appear here</b><small>Add or update a record to start building your farm history.</small></div>}</section>
      <section className="panel-v6 attention-panel"><div className="panel-v6-heading"><div><span className="section-kicker">A LITTLE NUDGE</span><h2>Worth a look</h2><p>Items that may need your attention.</p></div><CircleAlert size={19} className="attention-heading-icon"/></div>{quickAlerts.length?<div className="attention-list-v6">{quickAlerts.map((item,index)=>{const Icon=item.icon;return <Link to={item.path} key={`${item.title}-${index}`} className="attention-item-v6"><span className={`attention-icon ${item.type}`}><Icon size={16}/></span><span><b>{item.title}</b><small>{item.detail}</small></span><ArrowUpRight size={14}/></Link>})}</div>:<div className="inline-empty compact"><span><Check size={18}/></span><b>Nothing urgent right now</b><small>Your current records show no high-priority alerts.</small></div>}<Link className="panel-bottom-link" to="/tasks">Review operations <ArrowRight size={15}/></Link></section></div>

    <section className="quick-actions-v6"><div><span className="section-kicker">KEEP THE DAY MOVING</span><h2>Quick actions</h2></div><div className="quick-action-list"><Link to="/crops"><Sprout size={17}/> Add crop record <ArrowRight size={14}/></Link><Link to="/inventory"><Package size={17}/> Update inventory <ArrowRight size={14}/></Link><Link to="/irrigation"><Droplets size={17}/> Plan irrigation <ArrowRight size={14}/></Link><Link to="/tasks"><ClipboardCheck size={17}/> Create task <ArrowRight size={14}/></Link></div></section>
    <footer className="workspace-footer"><span>© {new Date().getFullYear()} SmartFarm 360</span><span>Local workspace preview · Records are saved in this browser on this device.</span></footer>
  </div>
}
