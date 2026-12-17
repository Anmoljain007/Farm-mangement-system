import { SearchX } from 'lucide-react'
export default function EmptyState({ text='No records found' }) { return <div className="empty-state"><SearchX size={27}/><b>{text}</b><span>Try changing your search or add a new record.</span></div> }
