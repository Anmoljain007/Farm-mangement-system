import { Construction, ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
export default function PagePlaceholder({ title, description }) {
  return <section className="placeholder-page">
    <div className="placeholder-icon"><Construction size={27}/></div>
    <p className="eyebrow">SMARTFARM WORKSPACE</p><h1>{title}</h1>
    <p>{description}</p>
    <div className="placeholder-note"><strong>Module foundation is ready.</strong><span>This page is included in the navigation and is ready for its feature-specific workflows, forms and data tables.</span></div>
    <Link className="button button-primary" to="/"><ArrowLeft size={16}/> Back to overview</Link>
  </section>
}