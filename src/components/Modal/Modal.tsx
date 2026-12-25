import React, { ReactNode, useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import styles from './Modal.module.css'

interface ModalProps {
  title: string
  submitLabel: string
  isSubmitting: boolean
  error?: string | null
  onSubmit: () => void
  onClose: () => void
  children: ReactNode
}

const FOCUSABLE = 'button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled)'

/** Модальная форма: держит фокус внутри и возвращает его туда, откуда её открыли. */
const Modal: React.FC<ModalProps> = ({ title, submitLabel, isSubmitting, error, onSubmit, onClose, children }) => {
  const titleId = useId()
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    formRef.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus()
    return () => opener?.focus?.()
  }, [])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') onClose()
    if (e.key !== 'Tab' || !formRef.current) return
    const items = Array.from(formRef.current.querySelectorAll<HTMLElement>(FOCUSABLE))
    const edge = e.shiftKey ? items[0] : items[items.length - 1]
    if (document.activeElement === edge) {
      e.preventDefault()
      ;(e.shiftKey ? items[items.length - 1] : items[0]).focus()
    }
  }

  return createPortal(
    <div className={styles.overlay} onKeyDown={handleKeyDown}>
      <form
        ref={formRef}
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onSubmit={(e) => {
          e.preventDefault()
          onSubmit()
        }}
      >
        <h2 id={titleId}>{title}</h2>
        {children}
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        <div className={styles.actions}>
          <button type="button" className="btn" onClick={onClose}>
            Отменить
          </button>
          <button type="submit" className="btn primary" disabled={isSubmitting}>
            {isSubmitting ? 'Сохраняем...' : submitLabel}
          </button>
        </div>
      </form>
    </div>,
    document.body,
  )
}

export default Modal
