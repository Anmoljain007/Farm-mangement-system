import { useState } from 'react'
import {
  ArrowRight, Plus, Download, MoreHorizontal, Sprout, LandPlot, IndianRupee,
  Users, Droplets, Package, ClipboardCheck, Sun, Wind, ThermometerSun,
  ChevronRight, TrendingUp
} from 'lucide-react'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { farms, activities } from '../data'
import StatCard from '../components/StatCard'

const chartData = [
  { month: 'Jan', revenue: 28000, expense: 18000 }, { month: 'Feb', revenue: 35000, expense: 22000 },
  { month: 'Mar', revenue: 31000, expense: 19000 }, { month: 'Apr', revenue: 46000, expense: 27000 },
  { month: 'May', revenue: 42000, expense: 25000 }, { month: 'Jun', revenue: 59000, expense: 31000 },
  { month: 'Jul', revenue: 52000, expense: 29000 }, { month: 'Aug', revenue: 68000, expense: 35000 },
  { month: 'Sep', revenue: 63000, expense: 33000 }, { month: 'Oct', revenue: 76000, expense: 39000 },
  { month: 'Nov', revenue: 71000, expense: 36000 }, { month: 'Dec', revenue: 86000, expense: 42000 },
]
const activityIcons = { Droplets, Package, ClipboardCheck, IndianRupee }
const money = n => `₹${n.toLocaleString('en-IN')}`

export default function Dashboard() {
  const [period, setPeriod] = useState('This year')
  return <div className="dashboard">
    <section className="welcome-row">
      <div><p className="eyebrow">TUESDAY, YOUR FARM AT A GLANCE</p><h1>Good morning, Admin <span>✦</span></h1><p className="welcome-subtitle">Here’s what’s happening across your farms today.</p></div>
      <div className="welcome-actions"><button className="button button-light"><Download size={16}/> Export report</button><button className="button button-primary"><Plus size={17}/> Add new record</button></div>
    </section>

    <section className="weather-banner">
      <div className="weather-main"><div className="weather-symbol"><Sun size={29}/></div><div><span className="weather-label">LOCAL WEATHER · MEERUT, UP</span><div className="weather-temp">28°<small>Sunny</small></div></div></div>
      <div className="weather-detail"><ThermometerSun size={18}/><span><small>Feels like</small><strong>30°C</strong></span></div>
      <div className="weather-detail"><Wind size={18}/><span><small>Wind</small><strong>12 km/h</strong></span></div>
      <div className="weather-detail"><Droplets size={18}/><span><small>Humidity</small><strong>54%</strong></span></div>
      <div className="weather-advice"><span className="advice-dot"/><span><strong>Good conditions</strong><small>Ideal for field activities</small></span><ChevronRight size={17}/></div>
    </section>

    <section className="stats-grid">
      <StatCard label="Total farmland" value="262 acres" change="+8.4%" note="vs last season" icon={LandPlot} tone="green"/>
      <StatCard label="Active crops" value="8 varieties" change="+2 crops" note="this season" icon={Sprout} tone="lime"/>
      <StatCard label="Season revenue" value="₹8.6L" change="+12.8%" note="vs last year" icon={IndianRupee} tone="blue"/>
      <StatCard label="Team members" value="24 people" change="2 new" note="this month" icon={Users} tone="violet"/>
    </section>

    <section className="main-grid">
      <article className="panel revenue-panel">
        <div className="panel-heading"><div><p className="eyebrow">FINANCIAL OVERVIEW</p><h2>Revenue & expenses</h2><p className="panel-subtitle">Track your farm's financial performance</p></div>
          <select className="select-control" value={period} onChange={e => setPeriod(e.target.value)}><option>This year</option><option>Last 6 months</option><option>This season</option></select>
        </div>
        <div className="chart-summary"><div><small>Total revenue</small><strong>₹8,64,200</strong><span className="chart-positive"><TrendingUp size={13}/> 12.8%</span></div><div><small>Total expenses</small><strong>₹4,12,800</strong><span className="chart-muted">47.8% of revenue</span></div></div>
        <div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <defs><linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#26845a" stopOpacity={0.19}/><stop offset="95%" stopColor="#26845a" stopOpacity={0}/></linearGradient><linearGradient id="expenseFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#e7ad58" stopOpacity={0.15}/><stop offset="95%" stopColor="#e7ad58" stopOpacity={0}/></linearGradient></defs>
          <CartesianGrid stroke="#edf0eb" vertical={false}/><XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#929b92', fontSize: 11 }} dy={10}/><YAxis axisLine={false} tickLine={false} tick={{ fill: '#929b92', fontSize: 11 }} tickFormatter={v => `${v/1000}k`}/>
          <Tooltip formatter={v => money(v)} contentStyle={{ border: '1px solid #e8ede7', borderRadius: 12, fontSize: 12, boxShadow: '0 8px 24px #1b392012' }}/>
          <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#26845a" strokeWidth={2.5} fill="url(#revenueFill)"/><Area type="monotone" dataKey="expense" name="Expenses" stroke="#e2a64d" strokeWidth={2} fill="url(#expenseFill)"/>
        </AreaChart></ResponsiveContainer></div>
        <div className="chart-legend"><span><i className="legend-dot revenue-dot"/> Revenue</span><span><i className="legend-dot expense-dot"/> Expenses</span></div>
      </article>

      <article className="panel farms-panel">
        <div className="panel-heading"><div><p className="eyebrow">YOUR LOCATIONS</p><h2>Farm performance</h2></div><button className="icon-button" aria-label="More options"><MoreHorizontal size={20}/></button></div>
        <div className="farm-list">{farms.map(farm => <div className="farm-item" key={farm.id}>
          <div className={`farm-thumb ${farm.color}`}><Sprout size={22}/></div>
          <div className="farm-info"><div className="farm-name-row"><strong>{farm.name}</strong><span className={`status-pill ${farm.status === 'Healthy' ? 'status-good' : 'status-warn'}`}>{farm.status}</span></div><small>{farm.location} · {farm.acres} acres</small><div className="progress-track"><i style={{ width: `${farm.progress}%` }}/></div><div className="farm-progress-label"><span>{farm.crops}</span><b>{farm.progress}%</b></div></div>
        </div>)}</div>
        <button className="text-link">View all farms <ArrowRight size={15}/></button>
      </article>
    </section>

    <section className="lower-grid">
      <article className="panel activity-panel">
        <div className="panel-heading"><div><p className="eyebrow">LATEST UPDATES</p><h2>Recent activity</h2></div><button className="text-link">View all <ArrowRight size={15}/></button></div>
        <div className="activity-list">{activities.map(item => { const Icon = activityIcons[item.icon]; return <div className="activity-item" key={item.title}><div className={`activity-icon ${item.tone}`}><Icon size={17}/></div><div className="activity-copy"><strong>{item.title}</strong><small>{item.detail}</small></div><time>{item.time}</time></div> })}</div>
      </article>
      <article className="panel tasks-panel">
        <div className="panel-heading"><div><p className="eyebrow">STAY ON TRACK</p><h2>Today's priorities</h2></div><span className="task-count">3 tasks</span></div>
        <div className="task-list"><label className="task-row"><input type="checkbox"/><span className="task-check"/><span><strong>Inspect north wheat field</strong><small>Green Valley Estate · 10:00 AM</small></span><i className="priority high">High</i></label><label className="task-row"><input type="checkbox"/><span className="task-check"/><span><strong>Review fertilizer stock</strong><small>Inventory · 12:30 PM</small></span><i className="priority medium">Medium</i></label><label className="task-row"><input type="checkbox"/><span className="task-check"/><span><strong>Approve worker attendance</strong><small>Team management · 04:00 PM</small></span><i className="priority low">Low</i></label></div>
        <button className="text-link">Open task manager <ArrowRight size={15}/></button>
      </article>
    </section>
    <footer className="dashboard-footer"><span>© 2026 SmartFarm 360. All rights reserved.</span><span>Growing smarter, every season <Sprout size={14}/></span></footer>
  </div>
}