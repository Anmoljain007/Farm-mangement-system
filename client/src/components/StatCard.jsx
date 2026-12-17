import { ArrowUpRight, ArrowDownRight } from 'lucide-react'
export default function StatCard({ label, value, change, positive = true, note, icon: Icon, tone }) {
  return <article className="stat-card">
    <div className="stat-top"><span>{label}</span><div className={`stat-icon ${tone}`}><Icon size={19}/></div></div>
    <div className="stat-value">{value}</div>
    <div className="stat-foot"><span className={`trend ${positive ? 'up' : 'down'}`}>{positive ? <ArrowUpRight size={14}/> : <ArrowDownRight size={14}/>} {change}</span><span>{note}</span></div>
  </article>
}