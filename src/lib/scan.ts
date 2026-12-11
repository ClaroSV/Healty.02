// Lectura de recetas: prepara el archivo, lo manda a la Edge Function
// read-prescription y convierte lo leído en registros del paciente.

import { FunctionsHttpError } from '@supabase/supabase-js'
import { ensureSession, supabase } from './supabase'
import { saveRecord } from './store'
import { parsePrescription, recognizeText } from './ocr'
import { todayISO, toDate } from './dates'
import type { MedicalDocument, NewRecord, PrescriptionReading } from './types'

export interface PreparedFile {
  /** base64 sin el encabezado "data:...;base64," */
  base64: string
  mediaType: string
  /** Vista previa reducida para guardar en el historial (null en PDF). */
  preview: string | null
  name: string
}

/** Reduce la foto (las del celular pesan varios MB) y la pasa a JPEG. */
function resizeImage(file: File, maxSide: number, quality: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(img.width * scale)
      canvas.height = Math.round(img.height * scale)
      canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(url)
      resolve(canvas.toDataURL('image/jpeg', quality))
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('No se pudo abrir la imagen.'))
    }
    img.src = url
  })
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve((reader.result as string).split(',')[1])
    reader.onerror = () => reject(new Error('No se pudo leer el archivo.'))
    reader.readAsDataURL(file)
  })
}

export async function prepareFile(file: File): Promise<PreparedFile> {
  if (file.type === 'application/pdf') {
    if (file.size > 10 * 1024 * 1024) throw new Error('El PDF pesa más de 10 MB.')
    return { base64: await fileToBase64(file), mediaType: 'application/pdf', preview: null, name: file.name }
  }
  if (!file.type.startsWith('image/')) throw new Error('Sube una foto (JPG, PNG) o un PDF.')
  // 1600 px de lado mayor: suficiente para leer letra a mano, y liviana para subir.
  const forReading = await resizeImage(file, 1600, 0.85)
  const preview = await resizeImage(file, 900, 0.7)
  return { base64: forReading.split(',')[1], mediaType: 'image/jpeg', preview, name: file.name }
}

/**
 * Lector que se usa: 'ocr' (gratis, en el navegador) por defecto, o 'claude'
 * si se configura VITE_READER=claude y la Edge Function está desplegada.
 */
export const READER: 'ocr' | 'claude' = import.meta.env.VITE_READER === 'claude' && supabase ? 'claude' : 'ocr'

/** Lee el documento con el lector configurado. */
export async function readDocument(file: PreparedFile, onProgress?: (p: number) => void): Promise<PrescriptionReading> {
  if (READER === 'claude') return readWithClaude(file)
  if (!file.preview) throw new Error('El lector gratuito solo lee fotos. Para un PDF, llena los datos a mano.')
  // Para OCR se usa la imagen grande (1600 px), no la vista previa.
  const text = await recognizeText(`data:image/jpeg;base64,${file.base64}`, onProgress)
  if (text.trim().length < 5) throw new Error('No se detectó texto. Toma la foto más cerca, con buena luz y sin sombras.')
  return parsePrescription(text)
}

/** Manda el archivo a la Edge Function y devuelve lo que leyó Claude. */
async function readWithClaude(file: PreparedFile): Promise<PrescriptionReading> {
  if (!supabase) throw new Error('La lectura automática necesita Supabase configurado.')
  await ensureSession()
  const { data, error } = await supabase.functions.invoke<PrescriptionReading>('read-prescription', {
    body: { file: file.base64, media_type: file.mediaType },
  })
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const body = await error.context.json().catch(() => null)
      throw new Error(body?.error ?? 'No se pudo leer el documento.')
    }
    throw new Error('No hay conexión con el servicio de lectura.')
  }
  if (!data) throw new Error('La lectura no devolvió datos.')
  return { ...data, medications: data.medications ?? [] }
}

/** Medicamento tal como queda en el formulario de revisión. */
export interface ReviewMedication {
  include: boolean
  name: string
  dose: string
  times_per_day: number
  start_time: string
  duration_days: string // '' = continuo
  instructions: string
}

export interface ReviewData {
  profileId: string
  kind: MedicalDocument['kind']
  title: string
  doctor: string
  specialty: string
  issued_date: string
  diagnosis: string
  addDiagnosis: boolean
  notes: string
  summary: string
  medications: ReviewMedication[]
}

export function reviewFromReading(r: PrescriptionReading | null, profileId: string): ReviewData {
  return {
    profileId,
    kind: r?.document_type ?? 'prescription',
    title: r?.specialty ? `Receta · ${r.specialty}` : r?.document_type === 'lab_result' ? 'Resultado de laboratorio' : 'Receta médica',
    doctor: r?.doctor ?? '',
    specialty: r?.specialty ?? '',
    issued_date: r?.issued_date && /^\d{4}-\d{2}-\d{2}$/.test(r.issued_date) ? r.issued_date : todayISO(),
    diagnosis: r?.diagnosis ?? '',
    addDiagnosis: Boolean(r?.diagnosis),
    notes: r?.notes ?? '',
    summary: r?.summary ?? '',
    medications: (r?.medications ?? []).map((m) => ({
      include: true,
      name: m.name,
      dose: m.dose ?? '',
      times_per_day: Math.min(4, Math.max(1, m.times_per_day ?? 1)),
      start_time: '08:00',
      duration_days: m.duration_days ? String(m.duration_days) : '',
      instructions: m.instructions ?? '',
    })),
  }
}

const orNull = (s: string) => (s.trim() === '' ? null : s.trim())

/**
 * Guarda el documento y, a partir de él, los medicamentos y el diagnóstico en
 * el historial del paciente. Devuelve cuántos registros se crearon.
 */
export async function saveReviewed(review: ReviewData, file: PreparedFile | null, reading: PrescriptionReading | null) {
  const doc: NewRecord<MedicalDocument> = {
    profile_id: review.profileId,
    kind: review.kind,
    title: review.title.trim() || 'Documento médico',
    doctor: orNull(review.doctor),
    specialty: orNull(review.specialty),
    issued_date: orNull(review.issued_date),
    diagnosis: orNull(review.diagnosis),
    summary: orNull(review.summary),
    notes: orNull(review.notes),
    image: file?.preview ?? null,
    extracted: reading,
  }
  const saved = await saveRecord('documents', doc)

  // El tratamiento empieza hoy (o en la fecha de la receta si es futura).
  const start = review.issued_date > todayISO() ? review.issued_date : todayISO()
  let meds = 0
  for (const m of review.medications.filter((x) => x.include && x.name.trim())) {
    const days = Number(m.duration_days)
    let end: string | null = null
    if (days > 0) {
      const d = toDate(start)
      d.setDate(d.getDate() + days - 1)
      end = todayISO(d)
    }
    await saveRecord('medications', {
      profile_id: review.profileId,
      name: m.name.trim(),
      dose: orNull(m.dose),
      times_per_day: m.times_per_day,
      start_time: m.start_time,
      start_date: start,
      end_date: end,
      notes: [m.instructions.trim(), review.doctor && `Recetado por ${review.doctor.trim()}`].filter(Boolean).join(' · ') || null,
      source_document_id: saved.id,
    })
    meds++
  }

  if (review.addDiagnosis && review.diagnosis.trim()) {
    await saveRecord('conditions', {
      profile_id: review.profileId,
      kind: 'disease',
      name: review.diagnosis.trim(),
      status: 'active',
      importance: 'medium',
      notes: `Diagnóstico de ${review.doctor.trim() || 'una receta'}${review.issued_date ? ` (${review.issued_date})` : ''}.`,
    })
  }

  return { document: saved, medications: meds, diagnosis: review.addDiagnosis && Boolean(review.diagnosis.trim()) }
}
