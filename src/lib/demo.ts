// Datos de ejemplo para probar Healty en segundos (una familia ficticia).

import { saveProfile, saveRecord } from './store'
import { todayISO } from './dates'
import { defaultEmergency, saveEmergency } from './emergency'

const shift = (days: number) => {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return todayISO(d)
}
const yearsAgo = (y: number, extraDays = 0) => {
  const d = new Date()
  d.setFullYear(d.getFullYear() - y)
  d.setDate(d.getDate() - extraDays)
  return todayISO(d)
}

export async function loadDemoData(): Promise<string> {
  const me = await saveProfile({
    full_name: 'Laura Hernández',
    birth_date: yearsAgo(34, 40),
    relationship: 'self',
    blood_type: 'O+',
    weight_kg: 62,
    height_cm: 164,
    notes: null,
  })
  const kid = await saveProfile({
    full_name: 'Mateo Hernández',
    birth_date: yearsAgo(1, 75),
    relationship: 'child',
    blood_type: 'O+',
    weight_kg: 10.5,
    height_cm: 78,
    notes: 'Nació prematuro (35 semanas).',
  })
  const grandpa = await saveProfile({
    full_name: 'Jorge Hernández',
    birth_date: yearsAgo(71, 120),
    relationship: 'parent',
    blood_type: 'A+',
    weight_kg: 80,
    height_cm: 170,
    notes: null,
  })

  await saveRecord('conditions', { profile_id: me.id, kind: 'allergy', name: 'Penicilina', status: 'active', importance: 'high', notes: 'Ronchas y dificultad para respirar.' })
  await saveRecord('conditions', { profile_id: me.id, kind: 'disease', name: 'Asma leve', status: 'controlled', importance: 'medium', notes: 'Usa inhalador en crisis.' })
  await saveRecord('conditions', { profile_id: grandpa.id, kind: 'disease', name: 'Hipertensión arterial', status: 'controlled', importance: 'high', notes: null })
  await saveRecord('conditions', { profile_id: grandpa.id, kind: 'device', name: 'Marcapasos', status: 'active', importance: 'high', notes: 'Implantado en 2021.' })
  await saveRecord('emergency_contacts', { profile_id: me.id, name: 'Carlos Hernández', relationship: 'Esposo', phone: '7000-1234' })
  await saveRecord('emergency_contacts', { profile_id: kid.id, name: 'Laura Hernández', relationship: 'Mamá', phone: '7000-5678' })

  await saveRecord('medications', { profile_id: me.id, name: 'Salbutamol inhalador', dose: '2 inhalaciones', times_per_day: 2, start_time: '08:00', start_date: shift(-20), end_date: null, notes: 'Solo si hay falta de aire.' })
  await saveRecord('medications', { profile_id: me.id, name: 'Amoxicilina', dose: '500 mg', times_per_day: 3, start_time: '07:00', start_date: shift(-2), end_date: shift(5), notes: 'Después de comer.' })
  await saveRecord('medications', { profile_id: grandpa.id, name: 'Losartán', dose: '50 mg', times_per_day: 1, start_time: '07:30', start_date: shift(-300), end_date: null, notes: null })
  await saveRecord('medications', { profile_id: kid.id, name: 'Acetaminofén jarabe', dose: '5 ml', times_per_day: 4, start_time: '06:00', start_date: shift(-1), end_date: shift(2), notes: 'Solo si tiene fiebre.' })

  await saveRecord('vaccinations', { profile_id: kid.id, vaccine: 'BCG (tuberculosis)', dose: 'Dosis única', applied_date: yearsAgo(1, 75), next_date: null, place: 'Hospital de Maternidad' })
  await saveRecord('vaccinations', { profile_id: kid.id, vaccine: 'Pentavalente', dose: '1ª dosis', applied_date: yearsAgo(1, 15), next_date: null, place: 'Unidad de salud' })
  await saveRecord('vaccinations', { profile_id: kid.id, vaccine: 'Pentavalente', dose: '2ª dosis', applied_date: yearsAgo(0, 320), next_date: null, place: 'Unidad de salud' })
  await saveRecord('vaccinations', { profile_id: kid.id, vaccine: 'Pentavalente', dose: '3ª dosis', applied_date: yearsAgo(0, 260), next_date: shift(12), place: 'Unidad de salud' })
  await saveRecord('vaccinations', { profile_id: kid.id, vaccine: 'SPR (sarampión, paperas y rubéola)', dose: '1ª dosis', applied_date: yearsAgo(0, 70), next_date: shift(-4), place: 'Unidad de salud' })

  await saveRecord('appointments', { profile_id: kid.id, title: 'Control pediátrico', doctor: 'Dra. Sofía Ramos', place: 'Clínica Santa Fe', date: shift(1), time: '10:30', notes: 'Llevar la tarjeta de vacunación.' })
  await saveRecord('appointments', { profile_id: grandpa.id, title: 'Cardiología', doctor: 'Dr. Ernesto Molina', place: 'Hospital Rosales', date: shift(6), time: '08:00', notes: 'Revisión del marcapasos.' })
  await saveRecord('appointments', { profile_id: me.id, title: 'Neumología', doctor: null, place: 'Clínica Médica Escalón', date: shift(15), time: '15:00', notes: null })
  await saveRecord('appointments', { profile_id: me.id, title: 'Odontología', doctor: 'Dr. Luis Pérez', place: null, date: shift(-10), time: '09:00', notes: null })

  // Tarjetas de emergencia (NFC). Si la base aún no tiene la columna
  // (supabase/emergency.sql), se omiten sin romper el resto de la demo.
  await saveRecord('emergency_contacts', { profile_id: grandpa.id, name: 'Laura Hernández', relationship: 'Hija', phone: '7000-5678' })
  try {
    await saveEmergency(me, {
      ...defaultEmergency(),
      religion: 'Católica',
      transfusion: 'accepts',
      organ_donor: 'yes',
      insurance: 'ISSS 0123-4567',
      instructions: 'Tengo asma. Si me falta el aire, uso el inhalador de salbutamol que llevo en el bolso.',
      show: { medications: true, religion: false, body: true, insurance: true, organ_donor: true, notes: false },
    })
    await saveEmergency(grandpa, {
      ...defaultEmergency(),
      religion: 'Testigo de Jehová',
      transfusion: 'refuses',
      transfusion_notes: 'Acepta sueros y expansores de volumen sin sangre.',
      instructions: 'Tiene marcapasos en el lado izquierdo del pecho. Es hipertenso y toma losartán cada mañana.',
      show: { medications: true, religion: true, body: false, insurance: false, organ_donor: false, notes: false },
    })
  } catch {
    // sin columna "emergency" todavía
  }

  return me.id
}
