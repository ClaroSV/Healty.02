// Supabase Edge Function: lee una receta médica, una caja de medicamento o un
// documento médico (foto o PDF) con Claude y devuelve los datos en JSON.
//
// La clave de Anthropic vive SOLO aquí, como secreto de Supabase:
//   supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
//   supabase functions deploy read-prescription
//
// Petición:  POST { file: "<base64 sin encabezado>", media_type: "image/jpeg" | "image/png" | "image/webp" | "application/pdf" }
// Respuesta: PrescriptionReading (ver src/lib/types.ts) o { error }

import Anthropic from 'npm:@anthropic-ai/sdk'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const
type ImageType = (typeof IMAGE_TYPES)[number]

const nullable = (type: string, description: string) => ({ type: [type, 'null'], description })

// Formato fijo de la respuesta (structured outputs): Claude no puede salirse de él.
const READING_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['document_type', 'patient_name', 'doctor', 'specialty', 'issued_date', 'diagnosis', 'medications', 'notes', 'summary'],
  properties: {
    document_type: {
      type: 'string',
      enum: ['prescription', 'medication_box', 'lab_result', 'other'],
      description: 'prescription = receta; medication_box = caja, blíster o etiqueta de un medicamento; lab_result = examen de laboratorio; other = otro documento médico.',
    },
    patient_name: nullable('string', 'Nombre del paciente tal como aparece, o null.'),
    doctor: nullable('string', 'Nombre del médico que firma, con "Dr." o "Dra." si aparece, o null.'),
    specialty: nullable('string', 'Especialidad del médico o de la clínica, o null.'),
    issued_date: nullable('string', 'Fecha del documento en formato YYYY-MM-DD, o null si no se lee.'),
    diagnosis: nullable('string', 'Diagnóstico o motivo escrito en el documento, o null. No lo inventes.'),
    medications: {
      type: 'array',
      description: 'Cada medicamento indicado. Lista vacía si no hay ninguno.',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'dose', 'times_per_day', 'duration_days', 'instructions'],
        properties: {
          name: { type: 'string', description: 'Nombre del medicamento (genérico o comercial) y su presentación si aparece.' },
          dose: nullable('string', 'Cantidad por toma, por ejemplo "500 mg", "1 tableta", "5 ml".'),
          times_per_day: nullable('integer', 'Tomas por día entre 1 y 4 (cada 24 h = 1, cada 12 h = 2, cada 8 h = 3, cada 6 h = 4). null si no se indica.'),
          duration_days: nullable('integer', 'Días de tratamiento si se indican (por ejemplo "por 7 días" = 7). null si es continuo o no se indica.'),
          instructions: nullable('string', 'Otras indicaciones: con comida, en ayunas, si hay dolor, etc.'),
        },
      },
    },
    notes: nullable('string', 'Otras indicaciones del documento (reposo, próxima cita, exámenes), o null.'),
    summary: { type: 'string', description: 'Resumen de una o dos oraciones, en español, de lo que dice el documento.' },
  },
} as const

const SYSTEM = `Lees documentos médicos para una app de historial familiar en El Salvador.
Transcribe con precisión lo que está escrito en la imagen: recetas (muchas veces escritas a mano), cajas de medicamentos, etiquetas o resultados.
Reglas:
- Si un dato no se lee o no aparece, usa null. Nunca inventes nombres, dosis ni fechas.
- Si la letra es difícil, escribe tu mejor lectura del nombre del medicamento.
- Convierte frecuencias como "c/8h" o "cada 8 horas" a tomas por día.
- Responde en español.`

const anthropic = new Anthropic() // lee ANTHROPIC_API_KEY de los secretos de Supabase

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Usa POST.' }, 405)

  let body: { file?: string; media_type?: string }
  try {
    body = await req.json()
  } catch {
    return json({ error: 'El cuerpo debe ser JSON.' }, 400)
  }
  const { file, media_type } = body
  if (!file || !media_type) return json({ error: 'Faltan "file" (base64) y "media_type".' }, 400)
  if (file.length > 14_000_000) return json({ error: 'El archivo es muy grande (máximo ~10 MB).' }, 413)

  let source: Anthropic.Beta.BetaContentBlockParam
  if (media_type === 'application/pdf') {
    source = { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: file } }
  } else if ((IMAGE_TYPES as readonly string[]).includes(media_type)) {
    source = { type: 'image', source: { type: 'base64', media_type: media_type as ImageType, data: file } }
  } else {
    return json({ error: `Tipo de archivo no soportado: ${media_type}` }, 415)
  }

  try {
    const response = await anthropic.beta.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 16000,
      // Si el modelo rechaza la petición, el API la reintenta con otro modelo.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: READING_SCHEMA } },
      system: SYSTEM,
      messages: [
        {
          role: 'user',
          content: [source, { type: 'text', text: 'Lee este documento médico y extrae sus datos.' }],
        },
      ],
    })

    if (response.stop_reason === 'refusal') {
      return json({ error: 'No se pudo leer este documento. Intenta con otra foto.' }, 422)
    }
    if (response.stop_reason === 'max_tokens') {
      return json({ error: 'El documento es demasiado largo para leerlo de una vez.' }, 422)
    }
    const text = response.content.find((b) => b.type === 'text')
    if (!text || text.type !== 'text') return json({ error: 'La lectura no devolvió datos.' }, 502)
    return json(JSON.parse(text.text))
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) {
      return json({ error: 'La clave de Anthropic no es válida. Revisa el secreto ANTHROPIC_API_KEY.' }, 500)
    }
    if (err instanceof Anthropic.RateLimitError) {
      return json({ error: 'Demasiadas lecturas seguidas. Espera un momento.' }, 429)
    }
    if (err instanceof Anthropic.APIError) {
      return json({ error: `Error del servicio de lectura (${err.status}).` }, 502)
    }
    return json({ error: 'No se pudo leer el documento.' }, 500)
  }
})

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
}
