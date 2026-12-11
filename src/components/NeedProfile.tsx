// Se muestra en cualquier sección cuando todavía no existe ningún perfil.

import { useState } from 'react'
import { Icon } from './Icon'
import { ProfileForm } from './ProfileForm'
import { Empty } from './ui'
import { useProfileCtx } from '../lib/profile-context'

export function NeedProfile() {
  const { setActiveId } = useProfileCtx()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Empty
        icon="user"
        title="Primero crea tu perfil"
        text="Con tu nombre y fecha de nacimiento ya puedes registrar medicamentos, vacunas y citas. Luego agregas a tu familia."
        action={
          <button className="btn" onClick={() => setOpen(true)}>
            <Icon name="plus" size={18} /> Crear mi perfil
          </button>
        }
      />
      {open && <ProfileForm firstProfile onClose={() => setOpen(false)} onSaved={(p) => setActiveId(p.id)} />}
    </>
  )
}
