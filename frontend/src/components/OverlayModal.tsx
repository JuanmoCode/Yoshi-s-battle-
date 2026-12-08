import type { ReactNode } from 'react'

interface OverlayModalProps {
  title: string
  children: ReactNode
  onClose: () => void
  label: string
}

export function OverlayModal({
  title,
  children,
  onClose,
  label,
}: OverlayModalProps) {
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        aria-labelledby="modal-title"
        aria-modal="true"
        className="retro-modal"
        role="dialog"
      >
        <div className="modal-topline">
          <span className="modal-label">{label}</span>
          <button
            aria-label="Cerrar ventana"
            className="modal-close"
            onClick={onClose}
            type="button"
          >
            ×
          </button>
        </div>
        <h2 id="modal-title">{title}</h2>
        <div className="modal-body">{children}</div>
      </section>
    </div>
  )
}
