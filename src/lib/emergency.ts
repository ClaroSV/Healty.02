// Tarjeta de emergencia: lo que ve un paramédico al tocar la etiqueta NFC
// (o abrir el enlace) de un perfil. Lo primordial se muestra siempre; lo demás
// solo si el usuario lo permitió en "Mi salud".

import { supabase } from './supabase'
import { listProfiles, listRecords, saveProfile } from './store'
import { medicationState } from './dates'
import type { Condition, EmergencyCard, EmergencyContact, EmergencyInfo, Medication, Profile } from './types'

export function defaultEmergency(): EmergencyInfo {
  return {
    enabled: true,
    religion: null,
    transfusion: null,
    transfusion_notes: null,
    organ_donor: null,
    insurance: null,
    instructions: null,
    show: { medications: true, religion: false, body: true, insurance: false, organ_donor: false, notes: false },
  }
}

export function emergencyUrl(profileId: string): string {
  return `${window.location.origin}/emergencia/${profileId}`
}

const IMPORTANCE_ORDER = ['high', 'medium', 'low']
const byImportance = (a: Condition, b: Condition) =>
  IMPORTANCE_ORDER.indexOf(a.importance) - IMPORTANCE_ORDER.indexOf(b.importance)

/** Misma regla que emergency_card() en supabase/emergency.sql, para el modo sin servidor. */
export function buildCard(
  p: Profile,
  conditions: Condition[],
  meds: Medication[],
  contacts: EmergencyContact[],
): EmergencyCard | null {
  const e = p.emergency
  if (!e?.enabled) return null
  const s = e.show
  const current = conditions.filter((c) => c.status !== 'resolved').sort(byImportance)
  return {
    full_name: p.full_name,
    birth_date: p.birth_date,
    blood_type: p.blood_type,
    transfusion: e.transfusion,
    transfusion_notes: e.transfusion_notes,
    instructions: e.instructions,
    weight_kg: s.body ? p.weight_kg : null,
    height_cm: s.body ? p.height_cm : null,
    notes: s.notes ? p.notes : null,
    religion: s.religion ? e.religion : null,
    insurance: s.insurance ? e.insurance : null,
    organ_donor: s.organ_donor ? e.organ_donor : null,
    allergies: current
      .filter((c) => c.kind === 'allergy')
      .map(({ name, notes, importance }) => ({ name, notes, importance })),
    conditions: current
      .filter((c) => c.kind !== 'allergy')
      .map(({ name, kind, status, notes, importance }) => ({ name, kind, status, notes, importance })),
    medications: s.medications
      ? meds
          .filter((m) => medicationState(m) === 'active')
          .sort((a, b) => a.name.localeCompare(b.name))
          .map(({ name, dose, times_per_day, notes }) => ({ name, dose, times_per_day, notes }))
      : null,
    contacts: [...contacts]
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map(({ name, relationship, phone }) => ({ name, relationship, phone })),
  }
}

/** Arma la tarjeta con los datos que este navegador puede leer (sin servidor o como dueño). */
async function loadLocalCard(profileId: string): Promise<EmergencyCard | null> {
  const profile = (await listProfiles()).find((p) => p.id === profileId)
  if (!profile) return null
  const ids = [profileId]
  const [conditions, meds, contacts] = await Promise.all([
    listRecords('conditions', ids),
    listRecords('medications', ids),
    listRecords('emergency_contacts', ids),
  ])
  return buildCard(profile, conditions, meds, contacts)
}

/**
 * Carga la tarjeta pública. Con Supabase usa la función emergency_card(), que
 * cualquiera puede llamar sin sesión. null = no existe o está desactivada.
 */
export async function loadEmergencyCard(profileId: string): Promise<EmergencyCard | null> {
  if (!/^[0-9a-f-]{36}$/i.test(profileId)) return null
  if (!supabase) return loadLocalCard(profileId)

  const { data, error } = await supabase.rpc('emergency_card', { p_id: profileId })
  if (!error) return (data as EmergencyCard | null) ?? null

  // Si aún no se corrió supabase/emergency.sql, el dueño puede verla igual.
  if (error.code === 'PGRST202' || /emergency_card/.test(error.message)) {
    const { data: session } = await supabase.auth.getSession()
    if (session.session) return loadLocalCard(profileId)
  }
  throw new Error('No se pudo cargar la tarjeta. Revisa tu conexión.')
}

export async function saveEmergency(profile: Profile, emergency: EmergencyInfo): Promise<Profile> {
  const { id, created_at: _created, ...rest } = profile
  try {
    return await saveProfile({ ...rest, emergency }, id)
  } catch (e) {
    const msg = e instanceof Error ? e.message : ''
    if (/emergency/.test(msg)) {
      throw new Error('Falta preparar la base de datos: corre supabase/emergency.sql en Supabase → SQL Editor.')
    }
    throw e
  }
}

// --------------------------------------------------------------- Web NFC

interface NdefWriter {
  write(message: { records: { recordType: string; data: string }[] }): Promise<void>
}

/** Solo Chrome en Android puede grabar etiquetas NFC desde una página web. */
export const nfcSupported = typeof window !== 'undefined' && 'NDEFReader' in window

export async function writeNfcTag(url: string): Promise<void> {
  const Reader = (window as unknown as { NDEFReader: new () => NdefWriter }).NDEFReader
  await new Reader().write({ records: [{ recordType: 'url', data: url }] })
}
