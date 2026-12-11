// Perfil activo: la familia comparte la cuenta y cada pantalla muestra los
// datos del perfil elegido arriba (Yo, un hijo, un abuelo...).

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useProfiles } from './store'
import type { Profile } from './types'

interface ProfileCtx {
  profiles: Profile[]
  active: Profile | null
  setActiveId: (id: string) => void
  loading: boolean
  error: string | null
}

const Ctx = createContext<ProfileCtx | null>(null)
const KEY = 'healty:active-profile'

export function ProfileProvider({ children }: { children: ReactNode }) {
  const { data: profiles, loading, error } = useProfiles()
  const [activeId, setActiveId] = useState<string | null>(() => localStorage.getItem(KEY))

  useEffect(() => {
    if (activeId) localStorage.setItem(KEY, activeId)
  }, [activeId])

  const active = useMemo(
    () => profiles.find((p) => p.id === activeId) ?? profiles[0] ?? null,
    [profiles, activeId],
  )

  return <Ctx.Provider value={{ profiles, active, setActiveId, loading, error }}>{children}</Ctx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useProfileCtx(): ProfileCtx {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useProfileCtx debe usarse dentro de <ProfileProvider>')
  return ctx
}
