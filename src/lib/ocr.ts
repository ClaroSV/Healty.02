// Lector de recetas GRATIS que corre en el navegador: Tesseract.js saca el
// texto de la foto (OCR) y este archivo busca en ese texto al médico, la
// fecha, el diagnóstico y los medicamentos con su dosis y frecuencia.
// Funciona bien con texto impreso (cajas, recetas a computadora); la letra a
// mano se lee mal, por eso el usuario siempre revisa antes de guardar.

import type { DocumentKind, PrescriptionReading, ReadMedication } from './types'

/** Extrae el texto de una imagen (data URL). `onProgress` va de 0 a 1. */
export async function recognizeText(image: string, onProgress?: (p: number) => void): Promise<string> {
  // Se carga solo cuando se usa: la librería y el idioma pesan varios MB.
  const { createWorker } = await import('tesseract.js')
  const worker = await createWorker('spa', 1, {
    logger: (m: { status: string; progress: number }) => {
      if (m.status === 'recognizing text') onProgress?.(m.progress)
    },
  })
  try {
    const { data } = await worker.recognize(image)
    return data.text
  } finally {
    await worker.terminate()
  }
}

// ------------------------------------------------------------- análisis

const MONTHS: Record<string, number> = {
  enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6,
  julio: 7, agosto: 8, septiembre: 9, setiembre: 9, octubre: 10, noviembre: 11, diciembre: 12,
}

const DOSE_RE = /(\d+(?:[.,]\d+)?)\s?(mg|mcg|µg|g|ml|mL|ui|UI|%|gotas?|tabletas?|tab|c[aá]psulas?|cucharaditas?|inhalaciones|puff)\b/i
/** Dosis con unidad de medida: marca el inicio de un medicamento nuevo. */
const STRENGTH_RE = /\d+(?:[.,]\d+)?\s?(mg|mcg|µg|g|ml|mL|ui|UI|%)\b/i
const FORM_RE = /\b(tabletas?|comprimidos?|c[aá]psulas?|jarabe|suspensi[oó]n|gotas|inhalador|ampollas?|crema|ung[uü]ento|sobres?|soluci[oó]n|spray)\b/i
const INSTRUCTION_RE =
  /(despu[eé]s de (?:comer|cada comida|los alimentos)|con (?:los )?alimentos|antes de (?:comer|dormir|cada comida)|en ayunas|al acostarse|si (?:hay|presenta) (?:dolor|fiebre|tos|crisis)|en caso de (?:dolor|fiebre))/i

const clean = (s: string) => s.replace(/\s+/g, ' ').replace(/^[\s\-•*·.,:;0-9)]+/, '').trim()
const pad = (n: number) => String(n).padStart(2, '0')

function findDate(text: string): string | null {
  const num = text.match(/\b(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})\b/)
  if (num) {
    const d = Number(num[1])
    const m = Number(num[2])
    let y = Number(num[3])
    if (y < 100) y += 2000
    if (d >= 1 && d <= 31 && m >= 1 && m <= 12) return `${y}-${pad(m)}-${pad(d)}`
  }
  const words = text.toLowerCase().match(/\b(\d{1,2})\s+de\s+([a-záéíóú]+)\s+(?:de|del)\s+(\d{4})\b/)
  if (words && MONTHS[words[2]]) return `${words[3]}-${pad(MONTHS[words[2]])}-${pad(Number(words[1]))}`
  return null
}

function timesPerDay(text: string): number | null {
  const t = text.toLowerCase()
  const every = t.match(/(?:cada|c\/|c\s)\s*(\d{1,2})\s*(?:h|hr|hrs|horas)\b/)
  if (every) {
    const hours = Number(every[1])
    if (hours > 0) return Math.min(4, Math.max(1, Math.round(24 / hours)))
  }
  if (/\b(una vez al d[ií]a|1 vez al d[ií]a|diari[oa]|cada d[ií]a|c\/24)\b/.test(t)) return 1
  if (/\b(dos veces|2 veces)\b/.test(t)) return 2
  if (/\b(tres veces|3 veces)\b/.test(t)) return 3
  if (/\b(cuatro veces|4 veces)\b/.test(t)) return 4
  return null
}

function durationDays(text: string): number | null {
  const t = text.toLowerCase()
  const days = t.match(/(?:por|x|durante)\s*(\d{1,3})\s*d[ií]as?/)
  if (days) return Number(days[1])
  const weeks = t.match(/(?:por|x|durante)\s*(\d{1,2})\s*semanas?/)
  if (weeks) return Number(weeks[1]) * 7
  return null
}

/**
 * ¿La línea empieza un medicamento nuevo? Tiene que traer un nombre antes de la
 * dosis ("Ibuprofeno 100 mg"); "5 ml cada 8 horas" es solo la indicación.
 */
function startsNewMedication(line: string): boolean {
  const m = line.match(STRENGTH_RE)
  if (!m) return false
  return clean(line.slice(0, m.index)).replace(/[^a-záéíóúñ]/gi, '').length >= 3
}

function findMedications(lines: string[]): ReadMedication[] {
  const meds: ReadMedication[] = []
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const dose = line.match(DOSE_RE)
    const form = line.match(FORM_RE)
    if (!dose && !form) continue
    // Líneas de encabezado o de la etiqueta que no son medicamentos.
    if (/\b(lote|vence|venc|exp|reg\.?|registro|contiene|cada .* contiene|excipiente|f[oó]rmula)\b/i.test(line)) continue

    // La frecuencia y la duración suelen venir en la misma línea o en la siguiente.
    const next = lines[i + 1] ?? ''
    const nextIsDetail = !startsNewMedication(next) && (timesPerDay(next) !== null || durationDays(next) !== null || INSTRUCTION_RE.test(next))
    const context = nextIsDetail ? `${line} ${next}` : line

    const name = clean(dose ? line.slice(0, dose.index) : line.slice(0, form!.index! + form![0].length))
    if (name.length < 3) continue
    meds.push({
      name: name.replace(/[,;:]+$/, ''),
      dose: dose ? `${dose[1]} ${dose[2]}` : null,
      times_per_day: timesPerDay(context),
      duration_days: durationDays(context),
      instructions: context.match(INSTRUCTION_RE)?.[0] ?? null,
    })
    if (nextIsDetail) i++
  }
  // Sin repetidos (la caja suele repetir el nombre en varios lados).
  return meds.filter((m, i) => meds.findIndex((x) => x.name.toLowerCase() === m.name.toLowerCase()) === i).slice(0, 8)
}

export function parsePrescription(raw: string): PrescriptionReading {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length > 1)
  const text = lines.join('\n')

  // [ \t] y no \s: el nombre no debe seguir en la línea de abajo.
  const doctor = text.match(/\b(Dra?\.?[ \t]+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?:[ \t]+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+){0,3})/)?.[1] ?? null
  const specialty = text.match(/\b([A-ZÁÉÍÓÚ]?[a-záéíóú]*(?:log[ií]a|iatr[ií]a)|Medicina (?:General|Interna|Familiar))\b/)?.[1] ?? null
  const diagnosis = text.match(/(?:diagn[oó]stico|dx|diag\.?)\s*[:.-]?\s*(.+)/i)?.[1]?.trim() ?? null
  // El nombre termina donde empieza otro campo de la misma línea (fecha, edad...).
  const patient =
    text
      .match(/(?:paciente|nombre)\s*[:.-]\s*(.+)/i)?.[1]
      ?.split(/\s{2,}|\b(?:fecha|edad|sexo|expediente)\b/i)[0]
      ?.trim() || null
  const medications = findMedications(lines)

  let kind: DocumentKind = 'prescription'
  if (/\b(resultado|laboratorio|hemoglobina|glucosa|hematocrito|colesterol|valores de referencia)\b/i.test(text)) kind = 'lab_result'
  else if (!doctor && /\b(lote|vence|venta|registro sanitario|exp\.?|v[ií]a oral|mant[eé]ngase)\b/i.test(text)) kind = 'medication_box'

  const summary =
    medications.length > 0
      ? `Se encontraron ${medications.length} medicamento(s)${doctor ? ` recetados por ${doctor}` : ''}.`
      : 'No se encontraron medicamentos en el texto; agrégalos a mano.'

  return {
    document_type: kind,
    patient_name: patient,
    doctor,
    specialty,
    issued_date: findDate(text),
    diagnosis,
    medications,
    notes: null,
    summary,
    raw_text: raw.trim(),
  }
}
