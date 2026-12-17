import { AlertTriangle } from 'lucide-react'
import Modal from './Modal'

export default function ConfirmDialog({ title = 'Are you sure?', message, confirmLabel = 'Confirm', danger = false, onConfirm, onCancel }) {
  return <Modal title={title} onClose={onCancel} variant="confirmation">
    <div className="confirm-dialog-content">
      <span className={`confirm-dialog-icon ${danger ? 'is-danger' : ''}`}><AlertTriangle size={22}/></span>
      <p>{message}</p>
      <div className="modal-actions">
        <button type="button" className="button button-outline" onClick={onCancel}>Cancel</button>
        <button type="button" className={danger ? 'button button-danger-outline' : 'button button-primary'} onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </div>
  </Modal>
}
