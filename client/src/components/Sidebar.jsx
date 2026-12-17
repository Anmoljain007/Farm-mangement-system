import { useEffect, useRef, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { Sprout, X, ChevronDown, ArrowUpRight, Check, Search, MapPin, Layers3 } from 'lucide-react'
import { navigation, modules } from '../features/config'
import { readStore, writeStore } from '../lib/storage'
export default function Sidebar({open,close,onNavigate}){
 const [farms,setFarms]=useState(()=>readStore('farms',modules.farms.seed));const [selected,setSelected]=useState(()=>readStore('selectedFarm','all'));const [user,setUser]=useState(()=>readStore('authUser',{name:'Farmer'}));const [avatar,setAvatar]=useState(()=>readStore('profile',{}).avatarDataUrl||'');const [farmMenuOpen,setFarmMenuOpen]=useState(false);const [farmQuery,setFarmQuery]=useState('');const farmPickerRef=useRef(null)
 useEffect(()=>{const sync=event=>{if(event.detail?.key==='farms'){setFarms(event.detail.value);if(selected!=='all'&&!event.detail.value.some(farm=>farm.id===selected)){setSelected('all');writeStore('selectedFarm','all')}}if(event.detail?.key==='selectedFarm')setSelected(event.detail.value);if(event.detail?.key==='authUser')setUser(event.detail.value||{name:'Farmer'});if(event.detail?.key==='profile')setAvatar(event.detail.value?.avatarDataUrl||'')};window.addEventListener('smartfarm:store',sync);return()=>window.removeEventListener('smartfarm:store',sync)},[selected])
 useEffect(()=>{const onPointerDown=event=>{if(!farmPickerRef.current?.contains(event.target))setFarmMenuOpen(false)};const onKeyDown=event=>{if(event.key==='Escape')setFarmMenuOpen(false)};document.addEventListener('pointerdown',onPointerDown);window.addEventListener('keydown',onKeyDown);return()=>{document.removeEventListener('pointerdown',onPointerDown);window.removeEventListener('keydown',onKeyDown)}},[])
 const chooseFarm=value=>{const result=writeStore('selectedFarm',value);if(result.ok){setSelected(value);setFarmMenuOpen(false);setFarmQuery('')}}
 const visibleFarms=farms.filter(farm=>(farm.name||'').toLowerCase().includes(farmQuery.trim().toLowerCase()))
 const initials=(user.name||'F').split(/\s+/).map(value=>value[0]).slice(0,2).join('').toUpperCase()
 return <><button className={`sidebar-scrim ${open?'visible':''}`} onClick={()=>{close();onNavigate?.()}} aria-label="Close navigation"/><aside className={`app-sidebar ${open?'sidebar-open':''}`}>
  <div className="sidebar-brand-row"><Link to="/dashboard" className="sidebar-brand" onClick={()=>{close();onNavigate?.()}}><span className="sidebar-brand-mark"><Sprout size={21}/></span><span className="sidebar-brand-text"><span className="sidebar-brand-name">SmartFarm <b>360</b></span><small>FARM MANAGEMENT SYSTEM</small></span></Link><button className="icon-button sidebar-close" onClick={()=>{close();onNavigate?.()}} aria-label="Close navigation"><X size={19}/></button></div>
  <div className="sidebar-farm-picker-wrap" ref={farmPickerRef}>
   <button type="button" className={`sidebar-farm-picker ${farmMenuOpen?'is-open':''}`} aria-haspopup="listbox" aria-expanded={farmMenuOpen} onClick={()=>setFarmMenuOpen(value=>!value)}>
    <span className="farm-picker-icon"><Layers3 size={17}/></span><span className="farm-picker-copy"><small>WORKING ACROSS</small><b>{selected==='all'?'All farms':farms.find(farm=>farm.id===selected)?.name||'All farms'}</b></span><ChevronDown className="farm-picker-chevron" size={16}/>
   </button>
   {farmMenuOpen&&<div className="farm-picker-menu" role="group" aria-label="Choose a farm">
    <label className="farm-picker-search"><Search size={14}/><input value={farmQuery} onChange={event=>setFarmQuery(event.target.value)} placeholder="Find a farm…" aria-label="Search farms"/></label>
    <button type="button" aria-pressed={selected==='all'} className={`farm-picker-option ${selected==='all'?'selected':''}`} onClick={()=>chooseFarm('all')}><span className="farm-option-icon all"><Layers3 size={15}/></span><span><b>All farms</b><small>Combined workspace view</small></span>{selected==='all'&&<Check size={16}/>}</button>
    {visibleFarms.map(farm=><button type="button" aria-pressed={selected===farm.id} key={farm.id} className={`farm-picker-option ${selected===farm.id?'selected':''}`} onClick={()=>chooseFarm(farm.id)}><span className="farm-option-icon"><MapPin size={15}/></span><span><b>{farm.name}</b><small>{farm.location||'Farm workspace'}</small></span>{selected===farm.id&&<Check size={16}/>}</button>)}
    {visibleFarms.length===0&&<div className="farm-picker-empty">{farms.length===0?'No farms added yet. Add your first farm from Farms.':`No farms match “${farmQuery}”.`}</div>}
    <div className="farm-picker-menu-foot">{farms.length} {farms.length===1?'farm':'farms'} in your workspace</div>
   </div>}
  </div>
  <nav className="sidebar-nav" aria-label="Workspace navigation">{navigation.map(group=><section className="sidebar-nav-group" key={group.title}><span className="sidebar-group-label">{group.title}</span>{group.items.map(item=>{const Icon=item.icon;return <NavLink key={item.key} to={item.path} end onClick={()=>{close();onNavigate?.()}} className={({isActive})=>`sidebar-link ${isActive?'active':''}`}><Icon size={18}/><span>{item.label}</span>{item.key==='dashboard'&&<i className="nav-live-dot"/>}</NavLink>})}</section>)}</nav>
  <div className="sidebar-bottom-card"><span className="sidebar-leaf-watermark"><Sprout size={50}/></span><b>Keep the whole<br/>farm in view.</b><small>One place for your everyday records.</small><Link to="/reports" onClick={()=>{close();onNavigate?.()}}>Explore reports <ArrowUpRight size={14}/></Link></div>
  <Link to="/profile" className="sidebar-account" onClick={()=>{close();onNavigate?.()}}><span className="sidebar-account-avatar">{avatar?<img src={avatar} alt=""/>:initials}</span><span><b>{user.name||'Farmer'}</b><small>Farmer account · My profile</small></span><ArrowUpRight size={15}/></Link>
  <div className="sidebar-version"><span>SMARTFARM 360</span><b>V7.1</b></div>
 </aside></>
}
