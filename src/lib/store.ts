// Capa de datos. Si Supabase está configurado (.env) los datos se guardan en
// la base de datos, protegidos por usuario (RLS). Si no, se guardan en el
// navegador (localStorage) para poder probar la interfaz sin servidor.
// Las pantallas solo usan las funciones de este archivo.

import { useCallback, useEffect, useState } from 'react'
import { ensureSession, supabase } from './supabase'
import type { NewRecord, Profile, RecordTable, RecordTables } from './types'

const PREFIX = 'healty:'
const CHANGE_EVENT = 'healty:change'

const ALL_TABLES: RecordTable[] = ['conditions', 'emergency_contacts', 'medications', 'vaccinations', 'appointments', 'documents']

function notifyChange(table: string) {
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: table }))
}

// ------------------------------------------------- respaldo: localStorage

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
  notifyChange(key)
}

const newId = () => crypto.randomUUID()
const now = () => new Date().toISOString()

// --------------------------------------------------------- Supabase

/** Postgres devuelve las horas como "08:00:00"; la app usa "08:00". */
function normalize<T>(row: T): T {
  const r = row as Record<string, unknown>
  for (const key of ['start_time', 'time']) {
    if (typeof r[key] === 'string') r[key] = (r[key] as string).slice(0, 5)
  }
  for (const key of ['weight_kg', 'height_cm']) {
    if (typeof r[key] === 'string') r[key] = Number(r[key])
  }
  return row
}

async function db() {
  await ensureSession()
  return supabase!
}

function check(error: { message: string } | null) {
  if (error) throw new Error(`No se pudo guardar en la base de datos: ${error.message}`)
}

// ---------------------------------------------------------------- perfiles

const profileOrder = (a: Profile, b: Profile) =>
  a.relationship === 'self' ? -1 : b.relationship === 'self' ? 1 : a.created_at.localeCompare(b.created_at)

export async function listProfiles(): Promise<Profile[]> {
  if (!supabase) return read<Profile>('profiles').sort(profileOrder)
  const { data, error } = await (await db()).from('profiles').select('*')
  check(error)
  return (data as Profile[]).map(normalize).sort(profileOrder)
}

export async function saveProfile(data: NewRecord<Profile>, id?: string): Promise<Profile> {
  if (supabase) {
    const client = await db()
    const query = id ? client.from('profiles').update(data).eq('id', id) : client.from('profiles').insert(data)
    const { data: row, error } = await query.select().single()
    check(error)
    notifyChange('profiles')
    return normalize(row as Profile)
  }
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
  if (supabase) {
    // Los registros del perfil se borran solos (on delete cascade).
    const { error } = await (await db()).from('profiles').delete().eq('id', id)
    check(error)
    notifyChange('profiles')
    return
  }
  write('profiles', read<Profile>('profiles').filter((p) => p.id !== id))
  for (const t of ALL_TABLES) {
    write(t, read<{ profile_id: string }>(t).filter((r) => r.profile_id !== id))
  }
}

// --------------------------------------------------------------- registros

export async function listRecords<K extends RecordTable>(
  table: K,
  profileIds: string[],
): Promise<RecordTables[K][]> {
  if (profileIds.length === 0) return []
  if (!supabase) return read<RecordTables[K]>(table).filter((r) => profileIds.includes(r.profile_id))
  const { data, error } = await (await db()).from(table).select('*').in('profile_id', profileIds)
  check(error)
  return (data as RecordTables[K][]).map(normalize)
}

export async function saveRecord<K extends RecordTable>(
  table: K,
  data: NewRecord<RecordTables[K]>,
  id?: string,
): Promise<RecordTables[K]> {
  if (supabase) {
    // Las tablas no tienen tipos generados: se trata la fila como objeto genérico.
    const t = (await db()).from(table as string)
    const values = data as Record<string, unknown>
    const query = id ? t.update(values).eq('id', id) : t.insert(values)
    const { data: row, error } = await query.select().single()
    check(error)
    notifyChange(table)
    return normalize(row as RecordTables[K])
  }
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
  if (supabase) {
    const { error } = await (await db()).from(table).delete().eq('id', id)
    check(error)
    notifyChange(table)
    return
  }
  write(table, read<{ id: string }>(table).filter((r) => r.id !== id))
}

// ------------------------------------------------------------------ hooks

/** Vuelve a ejecutar `load` cada vez que cambian los datos guardados. */
function useLive<T>(load: () => Promise<T>, initial: T, deps: unknown[]) {
  const [data, setData] = useState<T>(initial)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(load, deps)

  useEffect(() => {
    let alive = true
    const refresh = () =>
      run()
        .then((d) => {
          if (!alive) return
          setData(d)
          setError(null)
        })
        .catch((e: unknown) => alive && setError(e instanceof Error ? e.message : 'Error al cargar los datos.'))
        .finally(() => alive && setLoading(false))
    refresh()
    window.addEventListener(CHANGE_EVENT, refresh)
    window.addEventListener('storage', refresh) // cambios desde otra pestaña
    return () => {
      alive = false
      window.removeEventListener(CHANGE_EVENT, refresh)
      window.removeEventListener('storage', refresh)
    }
  }, [run])

  return { data, loading, error }
}

export function useProfiles() {
  return useLive(listProfiles, [] as Profile[], [])
}

export function useRecords<K extends RecordTable>(table: K, profileIds: string[]) {
  const key = profileIds.join(',')
  return useLive(() => listRecords(table, profileIds), [] as RecordTables[K][], [table, key])
}
