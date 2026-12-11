// Modelos de datos de Healty. Los nombres de los campos (snake_case) son los
// mismos que tendrán las tablas de Supabase, así el cambio de almacenamiento
// no obliga a tocar las pantallas.

export type Relationship = 'self' | 'child' | 'parent' | 'partner' | 'sibling' | 'other'

export const RELATIONSHIP_LABEL: Record<Relationship, string> = {
  self: 'Yo',
  child: 'Hijo/a',
  parent: 'Padre/Madre',
  partner: 'Pareja',
  sibling: 'Hermano/a',
  other: 'Otro familiar',
}

export const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const

export interface Profile {
  id: string
  full_name: string
  birth_date: string // YYYY-MM-DD
  relationship: Relationship
  blood_type: string | null
  weight_kg: number | null
  height_cm: number | null
  notes: string | null
  created_at: string
}

export type ConditionKind = 'allergy' | 'disease' | 'device' | 'procedure' | 'precaution'

export const CONDITION_KIND_LABEL: Record<ConditionKind, string> = {
  allergy: 'Alergia',
  disease: 'Enfermedad o padecimiento',
  device: 'Implante o dispositivo',
  procedure: 'Procedimiento o cirugía',
  precaution: 'Precaución especial',
}

export type ConditionStatus = 'active' | 'controlled' | 'remission' | 'resolved'

export const CONDITION_STATUS_LABEL: Record<ConditionStatus, string> = {
  active: 'Activo',
  controlled: 'Controlado',
  remission: 'En remisión',
  resolved: 'Superado',
}

export type Importance = 'low' | 'medium' | 'high'

export const IMPORTANCE_LABEL: Record<Importance, string> = {
  low: 'Baja',
  medium: 'Media',
  high: 'Alta',
}

export interface Condition {
  id: string
  profile_id: string
  kind: ConditionKind
  name: string
  status: ConditionStatus
  importance: Importance
  notes: string | null
  created_at: string
}

export interface EmergencyContact {
  id: string
  profile_id: string
  name: string
  relationship: string | null
  phone: string
  created_at: string
}

export interface Medication {
  id: string
  profile_id: string
  name: string
  dose: string | null // "500 mg", "1 tableta"...
  times_per_day: number // 1 a 4
  start_time: string // HH:MM, primera toma del día
  start_date: string // YYYY-MM-DD
  end_date: string | null // null = tratamiento continuo
  notes: string | null
  /** Receta de la que salió (si se registró leyendo un documento). */
  source_document_id?: string | null
  created_at: string
}

export interface Vaccination {
  id: string
  profile_id: string
  vaccine: string
  dose: string // "1ª dosis", "Refuerzo"...
  applied_date: string // YYYY-MM-DD
  next_date: string | null // próxima dosis
  place: string | null
  created_at: string
}

export interface Appointment {
  id: string
  profile_id: string
  title: string // especialidad o motivo
  doctor: string | null
  place: string | null
  date: string // YYYY-MM-DD
  time: string // HH:MM
  notes: string | null
  created_at: string
}

export type DocumentKind = 'prescription' | 'medication_box' | 'lab_result' | 'other'

export const DOCUMENT_KIND_LABEL: Record<DocumentKind, string> = {
  prescription: 'Receta médica',
  medication_box: 'Caja o etiqueta de medicamento',
  lab_result: 'Resultado de laboratorio',
  other: 'Otro documento',
}

/** Receta o documento médico guardado en el historial del paciente. */
export interface MedicalDocument {
  id: string
  profile_id: string
  kind: DocumentKind
  title: string
  doctor: string | null
  specialty: string | null
  issued_date: string | null // YYYY-MM-DD
  diagnosis: string | null
  summary: string | null
  notes: string | null
  /** Imagen reducida (data URL) para verla en el historial. */
  image: string | null
  /** Lo que devolvió la lectura automática, tal cual. */
  extracted: PrescriptionReading | null
  created_at: string
}

/** Medicamento leído de una receta o una caja. */
export interface ReadMedication {
  name: string
  dose: string | null
  times_per_day: number | null
  duration_days: number | null
  instructions: string | null
}

/** Resultado de leer un documento con IA (Edge Function read-prescription). */
export interface PrescriptionReading {
  document_type: DocumentKind
  patient_name: string | null
  doctor: string | null
  specialty: string | null
  issued_date: string | null
  diagnosis: string | null
  medications: ReadMedication[]
  notes: string | null
  summary: string
}

/** Tablas que guardan registros de un perfil. */
export interface RecordTables {
  conditions: Condition
  emergency_contacts: EmergencyContact
  medications: Medication
  vaccinations: Vaccination
  appointments: Appointment
  documents: MedicalDocument
}

export type RecordTable = keyof RecordTables

/** Lo que el formulario manda al guardar: sin id ni fecha de creación. */
export type NewRecord<T> = Omit<T, 'id' | 'created_at'>
