// Piezas de interfaz reutilizables: hoja de formulario, campos, avatar, estado vacío.

import { useEffect, useState, type ReactNode } from 'react'
import { Icon, type IconName } from './Icon'

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose])

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div className="sheet-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Cerrar">
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  )
}

/** Botones tipo píldora para elegir una opción (en vez de un <select>). */
export function Choices<T extends string | number>({
  value,
  options,
  onChange,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div className="choice-row">
      {options.map((o) => (
        <button
          type="button"
          key={String(o.value)}
          className={`choice ${o.value === value ? 'on' : ''}`}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Empty({
  icon,
  title,
  text,
  action,
}: {
  icon: IconName
  title: string
  text: string
  action?: ReactNode
}) {
  return (
    <div className="empty">
      <div className="icon-bubble">
        <Icon name={icon} size={24} />
      </div>
      <h3>{title}</h3>
      <p>{text}</p>
      {action}
    </div>
  )
}

export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('')
}

export function Avatar({ name, kid, large }: { name: string; kid?: boolean; large?: boolean }) {
  return <div className={`avatar ${kid ? 'kid' : ''} ${large ? 'lg' : ''}`}>{initials(name)}</div>
}

/**
 * Botón de borrar en dos pasos: el primer clic pide confirmación en el mismo
 * botón (sin ventanas emergentes del navegador).
 */
export function DeleteButton({ onConfirm, label = 'Eliminar' }: { onConfirm: () => void; label?: string }) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const t = setTimeout(() => setArmed(false), 3000)
    return () => clearTimeout(t)
  }, [armed])
  return (
    <button type="button" className="btn danger small" onClick={() => (armed ? onConfirm() : setArmed(true))}>
      <Icon name="trash" size={16} />
      {armed ? '¿Seguro? Toca otra vez' : label}
    </button>
  )
}

/** Convierte "" en null para los campos opcionales antes de guardar. */
export const orNull = (s: string) => (s.trim() === '' ? null : s.trim())
