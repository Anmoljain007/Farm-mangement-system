import { useState } from 'react'
import { ArrowDownRight, ArrowRight, ArrowUpRight, Sprout, Droplets, Package, Menu, X, MapPinned, Wallet, Tractor, ChevronDown, CalendarDays, ShieldCheck, SunMedium } from 'lucide-react'
import { Link } from 'react-router-dom'

const heroImage = 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=2200&q=92'
const fieldImage = 'https://images.unsplash.com/photo-1464226184884-fa280b87c399?auto=format&fit=crop&w=1400&q=88'
const harvestImage = 'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=1400&q=88'
const featureCards = [
  { icon: MapPinned, label: '01 / LAND', title: 'Know every acre.', text: 'Bring farms, fields, plot sizes and land details into one connected register.' },
  { icon: Sprout, label: '02 / CROPS', title: 'Follow every season.', text: 'Keep crop cycles, field activities and harvest expectations in context.' },
  { icon: Package, label: '03 / RESOURCES', title: 'Stay ahead of stock.', text: 'Track inputs, stock movements, reorder points and equipment running costs.' },
  { icon: Droplets, label: '04 / WATER', title: 'Plan with purpose.', text: 'Record irrigation schedules and compare planned water with actual use.' },
  { icon: Wallet, label: '05 / FINANCE', title: 'See where it goes.', text: 'Connect harvest payments, operating costs, budgets and farm income.' },
  { icon: Tractor, label: '06 / OPERATIONS', title: 'Keep work moving.', text: 'Organise people, tasks, machinery, maintenance and daily activity.' },
]
const faqs = [
  ['Who is SmartFarm 360 for?', 'It is designed for individual farmers who want one place to organise farm records and day-to-day operations.'],
  ['Can I manage multiple farms?', 'Yes. You can add multiple farms and switch between the all-farms view and an individual farm workspace.'],
  ['Do employees need their own accounts?', 'No. The farmer manages employee records, attendance and work assignments. Separate worker logins are not part of the current product scope.'],
  ['Is weather data live?', 'The current frontend uses clearly labelled sample weather conditions. A live weather provider has not been connected.'],
  ['Where are my farm records stored?', 'This version stores demo workspace records in this browser on this device. Cloud synchronization and server-side farm records are separate future work.'],
]

function Brand({ light = false }) {
  return <Link to="/" className={`v6-brand ${light ? 'is-light' : ''}`} aria-label="SmartFarm 360 home"><span className="v6-brand-icon"><Sprout size={20}/></span><span>smartfarm<span>360</span><small>FARM OPERATIONS, IN FOCUS</small></span></Link>
}

export default function LandingPage() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [openFaq, setOpenFaq] = useState(0)
  const closeMenu = () => setMobileOpen(false)
  return <div className="v6-public-shell" id="top">
    <header className="v6-public-nav">
      <Brand/>
      <nav className="v6-public-links" aria-label="Main navigation"><a href="#platform">Platform</a><a href="#workflow">How it works</a><a href="#preview">Workspace preview</a><a href="#faq">FAQ</a><a href="#contact">Contact</a></nav>
      <div className="v6-public-actions"><Link to="/login" className="v6-login-link">Log in</Link><Link to="/register" className="v6-nav-cta">Create workspace <ArrowUpRight size={15}/></Link></div>
      <button type="button" className="v6-mobile-toggle" aria-label={mobileOpen?'Close navigation':'Open navigation'} aria-expanded={mobileOpen} onClick={()=>setMobileOpen(value=>!value)}>{mobileOpen?<X size={20}/>:<Menu size={20}/>}</button>
      {mobileOpen&&<nav className="v6-mobile-nav" aria-label="Mobile navigation"><a href="#platform" onClick={closeMenu}>Platform</a><a href="#workflow" onClick={closeMenu}>How it works</a><a href="#preview" onClick={closeMenu}>Workspace preview</a><a href="#faq" onClick={closeMenu}>FAQ</a><a href="#contact" onClick={closeMenu}>Contact</a><Link to="/login" onClick={closeMenu}>Log in</Link><Link to="/register" className="v6-mobile-cta" onClick={closeMenu}>Create workspace <ArrowRight size={15}/></Link></nav>}
    </header>

    <main>
      <section className="v6-hero" style={{'--v6-hero-image':`url(${heroImage})`}}>
        <div className="v6-hero-overlay"/>
        <div className="v6-hero-content">
          <div className="v6-hero-eyebrow"><span/> A CLEARER WAY TO RUN YOUR FARM <i>·</i> SMARTFARM 360</div>
          <h1>Your farm.<br/>One <em>connected</em><br/>future.</h1>
          <p>From the first field record to the final sale, keep your land, crops, resources and finances working from the same picture.</p>
          <div className="v6-hero-actions"><Link to="/register" className="v6-hero-primary">Build your workspace <ArrowUpRight size={18}/></Link><a href="#platform" className="v6-hero-secondary">Explore the platform <ArrowDownRight size={17}/></a></div>
          <div className="v6-hero-note"><ShieldCheck size={15}/> Designed around the farmer. No separate worker login required.</div>
        </div>
        <div className="v6-hero-dashboard" aria-label="Illustrative SmartFarm dashboard preview">
          <div className="v6-preview-head"><span className="v6-preview-brand"><i><Sprout size={14}/></i> SMARTFARM <b>360</b></span><span className="v6-preview-live"><i/> WORKSPACE PREVIEW</span></div>
          <div className="v6-preview-greeting"><div><small>YOUR FARM AT A GLANCE</small><b>A better view of the day.</b></div><span><CalendarDays size={13}/> TODAY</span></div>
          <div className="v6-preview-kpis"><div><small>REGISTERED LAND</small><b>262 <i>ac</i></b><span>Across farm records</span></div><div><small>ACTIVE CROPS</small><b>08</b><span>Cycles in progress</span></div><div><small>TO REVIEW</small><b>05</b><span>Tasks and alerts</span></div></div>
          <div className="v6-preview-lower"><div className="v6-preview-field"><div><span>FIELD ACTIVITY</span><small>Illustrative trend</small></div><div className="v6-spark-bars">{[27,39,34,51,43,63,55,76,67,88,72,96].map((height,index)=><i key={index} style={{'--bar':`${height}%`}}/>)}</div><div className="v6-spark-labels"><span>JAN</span><span>APR</span><span>JUL</span><span>OCT</span></div></div><div className="v6-preview-alerts"><b>Worth a look</b><span><i className="lime"/> Stock nearing reorder</span><span><i className="amber"/> Irrigation planned</span><span><i className="blue"/> Crop record updated</span></div></div>
          <div className="v6-preview-foot"><span>FIELD TO FINANCE</span><b>One connected workspace <ArrowUpRight size={13}/></b></div>
        </div>
        <div className="v6-hero-bottom"><span>BUILT FOR THE PEOPLE WHO GROW OUR FOOD</span><span>01 <i/> 04 / CLARITY IN EVERY SEASON</span></div>
      </section>

      <section className="v6-manifesto"><div><span className="v6-kicker">THE FARM IS A WHOLE SYSTEM</span><h2>Good decisions start<br/>with <em>good information.</em></h2></div><p>Farm work is connected. A field affects a crop. A crop needs water and inputs. A harvest becomes a sale. SmartFarm 360 brings those records together so you can see the whole operation, not scattered pieces.</p><div className="v6-manifesto-mark"><Sprout size={30}/><span>GROW WITH<br/>A CLEARER VIEW</span></div></section>

      <section className="v6-platform-section" id="platform">
        <div className="v6-section-head"><div><span className="v6-kicker">ONE WORKSPACE / EVERYDAY OPERATIONS</span><h2>Tools for the work<br/><em>behind every harvest.</em></h2></div><p>Purposeful tools for the decisions farmers make every day — organised around real farms, fields and records.</p></div>
        <div className="v6-feature-bento">
          <article className="v6-feature-large" style={{'--feature-image':`url(${fieldImage})`}}><div className="v6-feature-image-overlay"/><div className="v6-feature-large-copy"><span>LAND & FIELD MANAGEMENT</span><h3>Start with the<br/>ground beneath you.</h3><p>Give every farm and plot a clear place in your records.</p><Link to="/register">Create your farm register <ArrowUpRight size={15}/></Link></div></article>
          <div className="v6-feature-grid">{featureCards.map((card,index)=>{const Icon=card.icon;return <article className={`v6-feature-tile v6-feature-tile-${index+1}`} key={card.label}><div className="v6-feature-tile-top"><span><Icon size={19}/></span><small>{card.label}</small></div><h3>{card.title}</h3><p>{card.text}</p><a className="v6-feature-tile-link" href="#contact">Explore how it fits <ArrowUpRight size={14}/></a></article>})}</div>
        </div>
      </section>

      <section className="v6-harvest-story" id="workflow"><div className="v6-harvest-image" style={{'--harvest-image':`url(${harvestImage})`}}><div className="v6-image-stamp"><span>FIELD NOTES</span><b>01—03</b></div><div className="v6-harvest-caption"><span>PLAN / RECORD / UNDERSTAND</span><b>Every season<br/>leaves a story.</b></div></div><div className="v6-harvest-copy"><span className="v6-kicker">A SIMPLE DAILY RHYTHM</span><h2>Less time searching.<br/><em>More time growing.</em></h2><p>Start with the land you manage. Add fields, crops and resources. Keep operations current as they happen. Then use reports to understand the work behind your results.</p><div className="v6-steps"><div><b>01</b><span><strong>Set up your land</strong><small>Register farms, field plots and growing areas.</small></span></div><div><b>02</b><span><strong>Record the work</strong><small>Keep crop, stock, irrigation and team activity together.</small></span></div><div><b>03</b><span><strong>See the whole picture</strong><small>Connect harvest, payments, costs and planning.</small></span></div></div><Link to="/register" className="v6-text-link">Start your farmer workspace <ArrowRight size={16}/></Link></div></section>

      <section className="v6-workspace-section" id="preview"><div className="v6-section-head"><div><span className="v6-kicker">BUILT TO FEEL CLEAR, NOT COMPLICATED</span><h2>Your operation,<br/><em>all in one view.</em></h2></div><p>Bring the useful signals together — acreage, active crop cycles, cash movement, open work and the records that need your attention.</p></div><div className="v6-workspace-frame"><div className="v6-workspace-rail"><span className="v6-workspace-logo"><Sprout size={17}/></span><i className="active"/><i/><i/><i/><i/><i/><i/></div><div className="v6-workspace-main"><div className="v6-workspace-top"><span>WORKSPACE <i>/</i> OVERVIEW</span><span>FARMER ACCOUNT <b>AJ</b></span></div><div className="v6-workspace-title"><div><small>THURSDAY / FARM OVERVIEW</small><b>A clear view of the day.</b></div><span>ALL FARMS⌄</span></div><div className="v6-workspace-metrics"><div><small>TOTAL FARMLAND</small><b>262 <i>ac</i></b><span>3 registered farms</span></div><div><small>ACTIVE CROPS</small><b>08</b><span>Crop cycles tracked</span></div><div><small>RECORDED INCOME</small><b>₹48.5k</b><span>Illustrative sample</span></div><div><small>PEOPLE ON RECORD</small><b>12</b><span>Managed by the farmer</span></div></div><div className="v6-workspace-bottom"><div className="v6-workspace-chart"><div><b>Income & expenses</b><small>Illustrative chart preview</small></div><div className="v6-workspace-chart-bars">{[28,42,32,57,47,62,51,75,64,82,70,93].map((height,index)=><i key={index} style={{'--bar':`${height}%`}}/>)}</div></div><div className="v6-workspace-list"><b>Farm activity</b><span><i/> Crop record updated</span><span><i/> Stock movement recorded</span><span><i/> Irrigation scheduled</span></div></div></div></div><small className="v6-preview-disclaimer">Illustrative sample interface. Figures shown here are not live farm data.</small></section>

      <section className="v6-promise-band"><div><span className="v6-kicker">A FARMER-FIRST PRODUCT</span><h2>One farmer.<br/><em>One clear command centre.</em></h2><p>Manage multiple farms from one account. Keep employee records and tasks under your control. No separate worker accounts are required.</p><Link to="/register" className="v6-promise-cta">Create your workspace <ArrowUpRight size={16}/></Link></div><div className="v6-promise-art"><img src={heroImage} alt="Green agricultural fields viewed across the landscape" loading="lazy"/><div className="v6-promise-badge"><SunMedium size={18}/><span><b>FARMER FIRST</b><small>DESIGNED AROUND YOUR DAY</small></span></div><div className="v6-promise-index">SMARTFARM 360 <i>·</i> 2026</div></div></section>

      <section className="v6-faq-section" id="faq"><div className="v6-section-head"><div><span className="v6-kicker">CLEAR EXPECTATIONS</span><h2>Good to <em>know.</em></h2></div><p>We believe a useful product should be clear about what it can do today and what still needs to be connected.</p></div><div className="v6-faq-list">{faqs.map(([question,answer],index)=><article className={`v6-faq-item ${openFaq===index?'open':''}`} key={question}><button type="button" aria-expanded={openFaq===index} onClick={()=>setOpenFaq(openFaq===index?-1:index)}><span><i>0{index+1}</i>{question}</span><ChevronDown size={18}/></button>{openFaq===index&&<p>{answer}</p>}</article>)}</div></section>

      <section className="v6-final-cta"><div className="v6-final-orbit">✳</div><span className="v6-kicker">BRING YOUR FARM INTO FOCUS</span><h2>Make your next<br/>season <em>clearer.</em></h2><p>Start building a more organised way to manage your farm — one record at a time.</p><Link to="/register" className="v6-hero-primary">Create your farmer workspace <ArrowRight size={17}/></Link><small>Frontend preview · Local browser workspace · No commercial plans are currently offered</small></section>
      <section className="v6-contact-section" id="contact"><div><span className="v6-kicker">QUESTIONS ABOUT THE PREVIEW?</span><h2>Start with a clearer<br/><em>way to work.</em></h2><p>SmartFarm 360 is currently a frontend preview. Create a local farmer workspace to explore the screens and workflows, or revisit the FAQ for what is and is not connected yet.</p></div><div className="v6-contact-actions"><Link to="/register" className="v6-contact-primary">Create a workspace <ArrowUpRight size={16}/></Link><a href="#faq" className="v6-contact-secondary">Read common questions <ArrowRight size={15}/></a></div></section>
    </main>

    <footer className="v6-public-footer"><div className="v6-footer-brand"><Brand light/><p>Thoughtful tools for the work of growing. One farmer, one connected workspace.</p><span className="v6-footer-note"><ShieldCheck size={14}/> Farmer-first by design</span></div><div className="v6-footer-column"><b>EXPLORE</b><a href="#platform">Platform</a><a href="#workflow">How it works</a><a href="#preview">Workspace preview</a><a href="#faq">FAQ</a></div><div className="v6-footer-column"><b>YOUR WORKSPACE</b><Link to="/login">Log in</Link><Link to="/register">Create account</Link><a href="#contact">Contact</a></div><div className="v6-footer-bottom"><small>© {new Date().getFullYear()} SmartFarm 360 · Frontend preview</small><span>Local demo workspace · No commercial plans currently offered</span><a href="#top" onClick={event=>{event.preventDefault();window.scrollTo({top:0,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}}>Back to top ↑</a></div></footer>
  </div>
}
