// Formulario para crear o editar un perfil (yo o un familiar).

import { useState, type FormEvent } from 'react'
import { deleteProfile, saveProfile } from '../lib/store'
import { BLOOD_TYPES, RELATIONSHIP_LABEL, type Profile, type Relationship } from '../lib/types'
import { todayISO } from '../lib/dates'
import { Choices, DeleteButton, Field, Sheet, orNull } from './ui'

interface Props {
  profile?: Profile
  /** Parentesco inicial al crear (por ejemplo "child" desde Vacunas). */
  defaultRelationship?: Relationship
  /** Si aún no hay perfiles, el primero es siempre "Yo". */
  firstProfile?: boolean
  onClose: () => void
  onSaved?: (p: Profile) => void
}

export function ProfileForm({ profile, defaultRelationship, firstProfile, onClose, onSaved }: Props) {
  const [fullName, setFullName] = useState(profile?.full_name ?? '')
  const [birthDate, setBirthDate] = useState(profile?.birth_date ?? '')
  const [relationship, setRelationship] = useState<Relationship>(
    profile?.relationship ?? (firstProfile ? 'self' : (defaultRelationship ?? 'child')),
  )
  const [bloodType, setBloodType] = useState(profile?.blood_type ?? '')
  const [weight, setWeight] = useState(profile?.weight_kg?.toString() ?? '')
  const [height, setHeight] = useState(profile?.height_cm?.toString() ?? '')
  const [notes, setNotes] = useState(profile?.notes ?? '')

  const relOptions = (Object.keys(RELATIONSHIP_LABEL) as Relationship[])
    .filter((r) => (firstProfile || profile?.relationship === 'self' ? r === 'self' : r !== 'self'))
    .map((r) => ({ value: r, label: RELATIONSHIP_LABEL[r] }))

  async function submit(e: FormEvent) {
    e.preventDefault()
    const saved = await saveProfile(
      {
        full_name: fullName.trim(),
        birth_date: birthDate,
        relationship,
        blood_type: orNull(bloodType),
        weight_kg: weight ? Number(weight) : null,
        height_cm: height ? Number(height) : null,
        notes: orNull(notes),
      },
      profile?.id,
    )
    onSaved?.(saved)
    onClose()
  }

  const title = profile ? 'Editar perfil' : firstProfile ? 'Crea tu perfil' : 'Agregar familiar'

  return (
    <Sheet title={title} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <Field label="Nombre completo">
          <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Ej. Ana Martínez" autoFocus />
        </Field>

        <div className="form-row">
          <Field label="Fecha de nacimiento">
            <input type="date" required max={todayISO()} value={birthDate} onChange={(e) => setBirthDate(e.target.value)} />
          </Field>
          <Field label="Tipo de sangre">
            <select value={bloodType} onChange={(e) => setBloodType(e.target.value)}>
              <option value="">No sé / no indicar</option>
              {BLOOD_TYPES.map((b) => (
                <option key={b}>{b}</option>
              ))}
            </select>
          </Field>
        </div>

        {relOptions.length > 1 && (
          <Field label="Parentesco">
            <Choices value={relationship} options={relOptions} onChange={setRelationship} />
          </Field>
        )}

        <div className="form-row">
          <Field label="Peso (kg)">
            <input type="number" min="0" step="0.1" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="Opcional" />
          </Field>
          <Field label="Estatura (cm)">
            <input type="number" min="0" step="1" value={height} onChange={(e) => setHeight(e.target.value)} placeholder="Opcional" />
          </Field>
        </div>

        <Field label="Notas" hint="Cualquier dato que un médico deba saber.">
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Opcional" />
        </Field>

        <div className="form-actions">
          {profile && profile.relationship !== 'self' && (
            <DeleteButton
              label="Eliminar perfil"
              onConfirm={async () => {
                await deleteProfile(profile.id)
                onClose()
              }}
            />
          )}
          <span className="spacer" />
          <button type="button" className="btn ghost" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn">{profile ? 'Guardar' : 'Crear perfil'}</button>
        </div>
      </form>
    </Sheet>
  )
}
