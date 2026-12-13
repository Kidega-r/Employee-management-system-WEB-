import { useEffect } from 'react'
import './WorkspaceModal.css'

export function WorkspaceModal({ open, onClose, title, eyebrow, children, footer, size = 'medium' }) {
  useEffect(() => {
    if (!open) return undefined
    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose()
    }
    document.body.classList.add('workspace-modal-open')
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.classList.remove('workspace-modal-open')
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="workspace-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className={`workspace-modal workspace-modal-${size}`} role="dialog" aria-modal="true" aria-labelledby="workspace-modal-title">
        <header className="workspace-modal-header">
          <div>{eyebrow && <p>{eyebrow}</p>}<h2 id="workspace-modal-title">{title}</h2></div>
          <button className="workspace-modal-close" type="button" onClick={onClose} aria-label="Close modal">×</button>
        </header>
        <div className="workspace-modal-body">{children}</div>
        {footer && <footer className="workspace-modal-footer">{footer}</footer>}
      </section>
    </div>
  )
}

export function ConfirmationDialog({ open, title = 'Confirm action', message, confirmLabel = 'Confirm', destructive = false, busy = false, onConfirm, onCancel }) {
  return (
    <WorkspaceModal
      open={open}
      onClose={busy ? () => {} : onCancel}
      title={title}
      size="small"
      footer={<><button className="workspace-modal-secondary" type="button" onClick={onCancel} disabled={busy}>Cancel</button><button className={destructive ? 'workspace-modal-danger' : 'workspace-modal-primary'} type="button" onClick={onConfirm} disabled={busy}>{busy ? 'Please wait…' : confirmLabel}</button></>}
    >
      <p className="workspace-confirmation-message">{message}</p>
    </WorkspaceModal>
  )
}
