// Recordatorios de citas con notificaciones del navegador.
// Mientras Healty esté abierto (aunque sea en otra pestaña), revisa cada
// minuto y avisa 1 día antes y 1 hora antes de cada cita.

import { useEffect } from 'react'
import { listProfiles, listRecords } from './store'
import { appointmentDate, formatTime } from './dates'

const SENT_KEY = 'healty:reminders-sent'
const WINDOWS = [
  { id: '24h', ms: 24 * 60 * 60 * 1000, label: 'mañana' },
  { id: '1h', ms: 60 * 60 * 1000, label: 'en menos de 1 hora' },
]

export const notificationsSupported = () => typeof window !== 'undefined' && 'Notification' in window

export function notificationsEnabled(): boolean {
  return notificationsSupported() && Notification.permission === 'granted'
}

export async function enableNotifications(): Promise<boolean> {
  if (!notificationsSupported()) return false
  const result = await Notification.requestPermission()
  return result === 'granted'
}

async function checkReminders() {
  if (!notificationsEnabled()) return
  const sent = new Set<string>(JSON.parse(localStorage.getItem(SENT_KEY) ?? '[]'))
  const profiles = await listProfiles()
  const appointments = await listRecords('appointments', profiles.map((p) => p.id))
  const now = Date.now()

  for (const a of appointments) {
    const diff = appointmentDate(a).getTime() - now
    if (diff < 0) continue
    // La ventana más corta que ya se alcanzó (1 h gana sobre 24 h).
    const win = [...WINDOWS].reverse().find((w) => diff <= w.ms)
    if (!win) continue
    const key = `${a.id}:${win.id}`
    if (sent.has(key)) continue
    const who = profiles.find((p) => p.id === a.profile_id)
    new Notification(`Cita ${win.label}: ${a.title}`, {
      body: `${who?.full_name ?? ''} · ${formatTime(a.time)}${a.place ? ` · ${a.place}` : ''}`,
      tag: key,
    })
    sent.add(key)
  }
  localStorage.setItem(SENT_KEY, JSON.stringify([...sent]))
}

export function useAppointmentReminders() {
  useEffect(() => {
    checkReminders()
    const t = setInterval(checkReminders, 60_000)
    return () => clearInterval(t)
  }, [])
}
