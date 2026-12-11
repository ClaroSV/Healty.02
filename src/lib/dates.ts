// Cálculos de fechas: edad, tomas de medicamentos y tiempo hasta una cita.
// Todas las fechas se manejan en la hora local del navegador.

import type { Appointment, Medication, Vaccination } from './types'

export const MINOR_AGE = 18

/** Fecha local de hoy en formato YYYY-MM-DD. */
export function todayISO(d = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Convierte "YYYY-MM-DD" (+ "HH:MM") en Date local, sin el desfase de UTC. */
export function toDate(date: string, time = '00:00'): Date {
  const [y, m, d] = date.split('-').map(Number)
  const [h, min] = time.split(':').map(Number)
  return new Date(y, m - 1, d, h || 0, min || 0)
}

export function ageFrom(birth: string, at = new Date()): number {
  const b = toDate(birth)
  let age = at.getFullYear() - b.getFullYear()
  const beforeBirthday =
    at.getMonth() < b.getMonth() || (at.getMonth() === b.getMonth() && at.getDate() < b.getDate())
  if (beforeBirthday) age--
  return age
}

export function isMinor(birth: string): boolean {
  return ageFrom(birth) < MINOR_AGE
}

/** "3 años", "8 meses" o "15 días": para bebés los años no dicen mucho. */
export function ageLabel(birth: string): string {
  const years = ageFrom(birth)
  if (years >= 2) return `${years} años`
  const b = toDate(birth)
  const n = new Date()
  const months = (n.getFullYear() - b.getFullYear()) * 12 + n.getMonth() - b.getMonth() - (n.getDate() < b.getDate() ? 1 : 0)
  if (months >= 1) return `${months} ${months === 1 ? 'mes' : 'meses'}`
  const days = Math.max(0, Math.floor((n.getTime() - b.getTime()) / 86_400_000))
  return `${days} ${days === 1 ? 'día' : 'días'}`
}

const dateFmt = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', year: 'numeric' })
const longFmt = new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long' })

export const formatDate = (iso: string) => dateFmt.format(toDate(iso))
export const formatLongDate = (iso: string) => longFmt.format(toDate(iso))

/** 08:00 → "8:00 a. m." */
export function formatTime(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number)
  const suffix = h < 12 ? 'a. m.' : 'p. m.'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`
}

// ------------------------------------------------------------ medicamentos

/** Horas de las tomas del día, repartidas cada 24/n horas desde la primera. */
export function doseTimes(med: Pick<Medication, 'start_time' | 'times_per_day'>): string[] {
  const [h, m] = med.start_time.split(':').map(Number)
  const step = (24 * 60) / med.times_per_day
  return Array.from({ length: med.times_per_day }, (_, i) => {
    const total = (h * 60 + m + Math.round(i * step)) % (24 * 60)
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
  }).sort()
}

export type MedState = 'upcoming' | 'active' | 'finished'

export function medicationState(med: Medication, today = todayISO()): MedState {
  if (med.start_date > today) return 'upcoming'
  if (med.end_date && med.end_date < today) return 'finished'
  return 'active'
}

/** Días que faltan para terminar el tratamiento (null si es continuo). */
export function daysLeft(med: Medication, today = todayISO()): number | null {
  if (!med.end_date) return null
  return Math.round((toDate(med.end_date).getTime() - toDate(today).getTime()) / 86_400_000)
}

/** Próxima toma de hoy (HH:MM) o null si ya pasaron todas. */
export function nextDose(med: Medication, at = new Date()): string | null {
  const nowMin = at.getHours() * 60 + at.getMinutes()
  return (
    doseTimes(med).find((t) => {
      const [h, m] = t.split(':').map(Number)
      return h * 60 + m >= nowMin
    }) ?? null
  )
}

// ------------------------------------------------------------------- citas

export function appointmentDate(a: Pick<Appointment, 'date' | 'time'>): Date {
  return toDate(a.date, a.time)
}

/** "Hoy", "Mañana", "En 5 días", "Hace 2 días"... */
export function relativeDay(iso: string, today = todayISO()): string {
  const diff = Math.round((toDate(iso).getTime() - toDate(today).getTime()) / 86_400_000)
  if (diff === 0) return 'Hoy'
  if (diff === 1) return 'Mañana'
  if (diff === -1) return 'Ayer'
  if (diff > 1) return diff < 7 ? `En ${diff} días` : diff < 60 ? `En ${Math.round(diff / 7)} sem.` : `En ${Math.round(diff / 30)} meses`
  const past = -diff
  return past < 7 ? `Hace ${past} días` : past < 60 ? `Hace ${Math.round(past / 7)} sem.` : `Hace ${Math.round(past / 30)} meses`
}

/** Enlace para crear el recordatorio en Google Calendar (1 hora de duración). */
export function googleCalendarUrl(a: Appointment, who: string): string {
  const start = appointmentDate(a)
  const end = new Date(start.getTime() + 60 * 60 * 1000)
  const fmt = (d: Date) => `${todayISO(d).replaceAll('-', '')}T${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}00`
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `Cita médica: ${a.title} (${who})`,
    dates: `${fmt(start)}/${fmt(end)}`,
    details: [a.doctor && `Médico: ${a.doctor}`, a.notes].filter(Boolean).join('\n'),
    location: a.place ?? '',
  })
  return `https://calendar.google.com/calendar/render?${params}`
}

// ------------------------------------------------------------------ vacunas

export type VaccineDue = 'overdue' | 'soon' | 'later' | 'none'

export function vaccineDue(v: Vaccination, today = todayISO()): VaccineDue {
  if (!v.next_date) return 'none'
  const diff = Math.round((toDate(v.next_date).getTime() - toDate(today).getTime()) / 86_400_000)
  if (diff < 0) return 'overdue'
  if (diff <= 30) return 'soon'
  return 'later'
}
