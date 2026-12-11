// Estructura común: barra superior, selector de perfil y navegación en cápsula.

import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { useProfileCtx } from '../lib/profile-context'
import { isMinor } from '../lib/dates'
import { useAppointmentReminders } from '../lib/reminders'
import { Icon, type IconName } from './Icon'
import { ProfileForm } from './ProfileForm'
import { Avatar } from './ui'

const TABS: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Inicio', icon: 'home' },
  { to: '/perfil', label: 'Mi salud', icon: 'heart' },
  { to: '/medicamentos', label: 'Medicinas', icon: 'pill' },
  { to: '/vacunas', label: 'Vacunas', icon: 'syringe' },
  { to: '/citas', label: 'Citas', icon: 'calendar' },
  { to: '/recetas', label: 'Recetas', icon: 'scan' },
]

export function Layout() {
  useAppointmentReminders()
  const { error } = useProfileCtx()
  return (
    <div className="app">
      <header className="topbar">
        <NavLink to="/" className="brand">
          <span className="brand-logo">
            <Icon name="logo" size={22} />
          </span>
          Healty<small>.</small>
        </NavLink>
      </header>

      {error && (
        <div className="notice coral" style={{ marginBottom: 20 }}>
          <Icon name="alert" />
          <div>{error}</div>
        </div>
      )}

      <Outlet />

      <footer className="footer">Healty · tu historial médico y el de tu familia, en un solo lugar.</footer>

      <nav className="nav" aria-label="Secciones">
        {TABS.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>
            <Icon name={t.icon} size={18} />
            {t.label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}

/** Píldoras para cambiar de perfil (Yo, hijos, padres...) y agregar uno nuevo. */
export function ProfileSwitcher({ onlyMinors = false, selectedId }: { onlyMinors?: boolean; selectedId?: string }) {
  const { profiles, active, setActiveId } = useProfileCtx()
  const [adding, setAdding] = useState(false)
  const list = onlyMinors ? profiles.filter((p) => isMinor(p.birth_date)) : profiles
  const current = selectedId ?? active?.id

  return (
    <>
      <div className="profile-switch">
        {list.map((p) => (
          <button key={p.id} className={`profile-pill ${current === p.id ? 'on' : ''}`} onClick={() => setActiveId(p.id)}>
            <Avatar name={p.full_name} kid={isMinor(p.birth_date)} />
            {p.relationship === 'self' ? 'Yo' : p.full_name.split(' ')[0]}
          </button>
        ))}
        <button className="profile-pill add" onClick={() => setAdding(true)}>
          <Icon name="plus" size={16} /> {onlyMinors ? 'Agregar menor' : 'Familiar'}
        </button>
      </div>
      {adding && (
        <ProfileForm
          firstProfile={profiles.length === 0}
          defaultRelationship="child"
          onClose={() => setAdding(false)}
          onSaved={(p) => setActiveId(p.id)}
        />
      )}
    </>
  )
}
