// Capa de datos. Por ahora guarda todo en el navegador (localStorage) para
// poder diseñar y probar la interfaz sin servidor. Las funciones ya son
// asíncronas y usan los mismos nombres de tabla que Supabase: para pasar a la
// base de datos real solo se cambia este archivo.

import { useCallback, useEffect, useState } from 'react'
import type { NewRecord, Profile, RecordTable, RecordTables } from './types'

const PREFIX = 'healty:'
const CHANGE_EVENT = 'healty:change'

function read<T>(key: string): T[] {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + key) ?? '[]') as T[]
  } catch {
    return []
  }
}

function write<T>(key: string, rows: T[]) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(rows))
  } catch {
    throw new Error('El navegador se quedó sin espacio para guardar. Elimina algunos documentos con foto.')
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: key }))
}

const newId = () => crypto.randomUUID()
const now = () => new Date().toISOString()

// ---------------------------------------------------------------- perfiles

export async function listProfiles(): Promise<Profile[]> {
  return read<Profile>('profiles').sort((a, b) =>
    a.relationship === 'self' ? -1 : b.relationship === 'self' ? 1 : a.created_at.localeCompare(b.created_at),
  )
}

export async function saveProfile(data: NewRecord<Profile>, id?: string): Promise<Profile> {
  const rows = read<Profile>('profiles')
  if (id) {
    const updated = rows.map((p) => (p.id === id ? { ...p, ...data } : p))
    write('profiles', updated)
    return updated.find((p) => p.id === id)!
  }
  const profile: Profile = { ...data, id: newId(), created_at: now() }
  write('profiles', [...rows, profile])
  return profile
}

export async function deleteProfile(id: string): Promise<void> {
  write('profiles', read<Profile>('profiles').filter((p) => p.id !== id))
  const tables: RecordTable[] = ['conditions', 'emergency_contacts', 'medications', 'vaccinations', 'appointments', 'documents']
  for (const t of tables) {
    write(t, read<{ profile_id: string }>(t).filter((r) => r.profile_id !== id))
  }
}

// --------------------------------------------------------------- registros

export async function listRecords<K extends RecordTable>(
  table: K,
  profileIds: string[],
): Promise<RecordTables[K][]> {
  return read<RecordTables[K]>(table).filter((r) => profileIds.includes(r.profile_id))
}

export async function saveRecord<K extends RecordTable>(
  table: K,
  data: NewRecord<RecordTables[K]>,
  id?: string,
): Promise<RecordTables[K]> {
  const rows = read<RecordTables[K]>(table)
  if (id) {
    const updated = rows.map((r) => (r.id === id ? { ...r, ...data } : r))
    write(table, updated)
    return updated.find((r) => r.id === id)!
  }
  const row = { ...data, id: newId(), created_at: now() } as RecordTables[K]
  write(table, [...rows, row])
  return row
}

export async function deleteRecord(table: RecordTable, id: string): Promise<void> {
  write(table, read<{ id: string }>(table).filter((r) => r.id !== id))
}

// ------------------------------------------------------------------ hooks

/** Vuelve a ejecutar `load` cada vez que cambian los datos guardados. */
function useLive<T>(load: () => Promise<T>, initial: T, deps: unknown[]) {
  const [data, setData] = useState<T>(initial)
  const [loading, setLoading] = useState(true)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(load, deps)

  useEffect(() => {
    let alive = true
    const refresh = () =>
      run().then((d) => {
        if (alive) {
          setData(d)
          setLoading(false)
        }
      })
    refresh()
    window.addEventListener(CHANGE_EVENT, refresh)
    window.addEventListener('storage', refresh) // cambios desde otra pestaña
    return () => {
      alive = false
      window.removeEventListener(CHANGE_EVENT, refresh)
      window.removeEventListener('storage', refresh)
    }
  }, [run])

  return { data, loading }
}

export function useProfiles() {
  return useLive(listProfiles, [] as Profile[], [])
}

export function useRecords<K extends RecordTable>(table: K, profileIds: string[]) {
  const key = profileIds.join(',')
  return useLive(() => listRecords(table, profileIds), [] as RecordTables[K][], [table, key])
}
