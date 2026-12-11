// "Mi salud": datos generales del perfil, alergias y condiciones, y contactos de emergencia.

import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ProfileSwitcher } from '../components/Layout'
import { Icon } from '../components/Icon'
import { NeedProfile } from '../components/NeedProfile'
import { ProfileForm } from '../components/ProfileForm'
import { EmergencyPanel } from '../components/EmergencyPanel'
import { Avatar, Choices, DeleteButton, Empty, Field, Sheet, orNull } from '../components/ui'
import { useProfileCtx } from '../lib/profile-context'
import { deleteRecord, saveRecord, useRecords } from '../lib/store'
import { ageLabel, formatDate, isMinor } from '../lib/dates'
import {
  CONDITION_KIND_LABEL,
  CONDITION_STATUS_LABEL,
  IMPORTANCE_LABEL,
  RELATIONSHIP_LABEL,
  type Condition,
  type ConditionKind,
  type ConditionStatus,
  type EmergencyContact,
  type Importance,
} from '../lib/types'

const KIND_ORDER: ConditionKind[] = ['allergy', 'disease', 'device', 'procedure', 'precaution']
const KIND_ICON = { allergy: 'alert', disease: 'heart', device: 'shield', procedure: 'doctor', precaution: 'alert' } as const

export function HealthPage() {
  const { active } = useProfileCtx()
  const ids = active ? [active.id] : []
  const { data: conditions } = useRecords('conditions', ids)
  const { data: contacts } = useRecords('emergency_contacts', ids)
  const [editProfile, setEditProfile] = useState(false)
  const [condition, setCondition] = useState<Condition | ConditionKind | null>(null)
  const [contact, setContact] = useState<EmergencyContact | 'new' | null>(null)

  if (!active) return <NeedProfile />

  const sorted = [...conditions].sort(
    (a, b) =>
      KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) ||
      ['high', 'medium', 'low'].indexOf(a.importance) - ['high', 'medium', 'low'].indexOf(b.importance),
  )
  const allergies = sorted.filter((c) => c.kind === 'allergy')
  const others = sorted.filter((c) => c.kind !== 'allergy')

  return (
    <>
      <ProfileSwitcher />
      <div className="page-head">
        <div>
          <div className="eyebrow">
            <Icon name="heart" size={14} /> Información médica
          </div>
          <h1>{active.relationship === 'self' ? 'Mi salud' : `Salud de ${active.full_name.split(' ')[0]}`}</h1>
          <p>Lo que un médico o un paramédico necesita saber: alergias, padecimientos y a quién llamar.</p>
        </div>
        <Link to="/ficha" className="btn ghost">
          <Icon name="file" size={18} /> Ver ficha médica
        </Link>
      </div>

      {/* Ficha general */}
      <div className="card">
        <div className="row top">
          <Avatar name={active.full_name} kid={isMinor(active.birth_date)} large />
          <div className="grow">
            <div className="row between top">
              <div>
                <div className="item-title" style={{ fontSize: 20 }}>{active.full_name}</div>
                <div className="item-sub">
                  {RELATIONSHIP_LABEL[active.relationship]} · {ageLabel(active.birth_date)} · {formatDate(active.birth_date)}
                </div>
              </div>
              <button className="btn ghost small" onClick={() => setEditProfile(true)}>
                <Icon name="edit" size={15} /> Editar
              </button>
            </div>
          </div>
        </div>
        <div className="divider" />
        <div className="grid grid-3" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
          <div className="stat">
            <strong style={{ color: 'var(--coral)' }}>{active.blood_type ?? '—'}</strong>
            <span>Tipo de sangre</span>
          </div>
          <div className="stat">
            <strong>{active.weight_kg ?? '—'}</strong>
            <span>Peso (kg)</span>
          </div>
          <div className="stat">
            <strong>{active.height_cm ?? '—'}</strong>
            <span>Estatura (cm)</span>
          </div>
        </div>
        {active.notes && (
          <>
            <div className="divider" />
            <p className="muted" style={{ fontSize: 14, lineHeight: 1.5 }}>{active.notes}</p>
          </>
        )}
      </div>

      {/* Tarjeta de emergencia (NFC) */}
      <EmergencyPanel
        profile={active}
        allergies={allergies.filter((c) => c.status !== 'resolved').length}
        conditions={others.filter((c) => c.status !== 'resolved').length}
        contacts={contacts.length}
      />

      {/* Alergias */}
      <section className="section">
        <div className="section-title">
          Alergias <button className="btn ghost small" onClick={() => setCondition('allergy')}><Icon name="plus" size={15} /> Agregar</button>
        </div>
        {allergies.length === 0 ? (
          <p className="faint">Sin alergias registradas. Si no tiene ninguna conocida, puedes dejarlo así.</p>
        ) : (
          <div className="grid grid-2">
            {allergies.map((c) => (
              <ConditionCard key={c.id} c={c} onClick={() => setCondition(c)} />
            ))}
          </div>
        )}
      </section>

      {/* Condiciones */}
      <section className="section">
        <div className="section-title">
          Padecimientos y enfermedades crónicas
          <button className="btn ghost small" onClick={() => setCondition('disease')}><Icon name="plus" size={15} /> Agregar</button>
        </div>
        {others.length === 0 ? (
          <Empty
            icon="heart"
            title="Sin padecimientos registrados"
            text="Enfermedades crónicas, cirugías, implantes o cualquier precaución especial."
            action={<button className="btn" onClick={() => setCondition('disease')}><Icon name="plus" size={18} /> Agregar</button>}
          />
        ) : (
          <div className="grid grid-2">
            {others.map((c) => (
              <ConditionCard key={c.id} c={c} onClick={() => setCondition(c)} />
            ))}
          </div>
        )}
      </section>

      {/* Contactos */}
      <section className="section">
        <div className="section-title">
          Contactos de emergencia
          <button className="btn ghost small" onClick={() => setContact('new')}><Icon name="plus" size={15} /> Agregar</button>
        </div>
        {contacts.length === 0 ? (
          <p className="faint">Agrega al menos una persona a quien llamar en caso de emergencia.</p>
        ) : (
          <div className="grid grid-2">
            {contacts.map((c) => (
              <div key={c.id} className="card tight click" onClick={() => setContact(c)}>
                <div className="row">
                  <div className="icon-bubble coral"><Icon name="phone" /></div>
                  <div className="grow">
                    <div className="item-title">{c.name}</div>
                    <div className="item-sub">{c.relationship ? `${c.relationship} · ` : ''}{c.phone}</div>
                  </div>
                  <a className="btn small" href={`tel:${c.phone}`} onClick={(e) => e.stopPropagation()}>
                    Llamar
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {editProfile && <ProfileForm profile={active} onClose={() => setEditProfile(false)} />}
      {condition && (
        <ConditionForm
          profileId={active.id}
          condition={typeof condition === 'string' ? undefined : condition}
          defaultKind={typeof condition === 'string' ? condition : condition.kind}
          onClose={() => setCondition(null)}
        />
      )}
      {contact && (
        <ContactForm profileId={active.id} contact={contact === 'new' ? undefined : contact} onClose={() => setContact(null)} />
      )}
    </>
  )
}

function ConditionCard({ c, onClick }: { c: Condition; onClick: () => void }) {
  const tone = c.importance === 'high' ? 'coral' : c.importance === 'medium' ? 'amber' : ''
  return (
    <div className="card tight click" onClick={onClick}>
      <div className="row top">
        <div className={`icon-bubble ${tone}`}>
          <Icon name={KIND_ICON[c.kind]} />
        </div>
        <div className="grow">
          <div className="item-title">{c.name}</div>
          <div className="item-sub">{CONDITION_KIND_LABEL[c.kind]}</div>
          <div className="chips" style={{ marginTop: 8 }}>
            <span className={`chip ${c.status === 'active' ? 'teal' : ''}`}>{CONDITION_STATUS_LABEL[c.status]}</span>
            <span className={`chip ${tone}`}>Importancia {IMPORTANCE_LABEL[c.importance].toLowerCase()}</span>
          </div>
          {c.notes && <div className="faint" style={{ marginTop: 8 }}>{c.notes}</div>}
        </div>
      </div>
    </div>
  )
}

function ConditionForm({
  profileId,
  condition,
  defaultKind,
  onClose,
}: {
  profileId: string
  condition?: Condition
  defaultKind: ConditionKind
  onClose: () => void
}) {
  const [kind, setKind] = useState<ConditionKind>(condition?.kind ?? defaultKind)
  const [name, setName] = useState(condition?.name ?? '')
  const [status, setStatus] = useState<ConditionStatus>(condition?.status ?? 'active')
  const [importance, setImportance] = useState<Importance>(condition?.importance ?? (defaultKind === 'allergy' ? 'high' : 'medium'))
  const [notes, setNotes] = useState(condition?.notes ?? '')

  async function submit(e: FormEvent) {
    e.preventDefault()
    await saveRecord('conditions', { profile_id: profileId, kind, name: name.trim(), status, importance, notes: orNull(notes) }, condition?.id)
    onClose()
  }

  return (
    <Sheet title={condition ? 'Editar' : kind === 'allergy' ? 'Nueva alergia' : 'Nuevo padecimiento'} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <Field label="Tipo">
          <Choices value={kind} onChange={setKind} options={KIND_ORDER.map((k) => ({ value: k, label: CONDITION_KIND_LABEL[k] }))} />
        </Field>
        <Field label="Nombre">
          <input
            required
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={kind === 'allergy' ? 'Ej. Penicilina, maní, picadura de abeja' : 'Ej. Asma, diabetes tipo 2'}
          />
        </Field>
        <Field label="Estado">
          <Choices
            value={status}
            onChange={setStatus}
            options={(Object.keys(CONDITION_STATUS_LABEL) as ConditionStatus[]).map((s) => ({ value: s, label: CONDITION_STATUS_LABEL[s] }))}
          />
        </Field>
        <Field label="Importancia en una emergencia">
          <Choices
            value={importance}
            onChange={setImportance}
            options={(Object.keys(IMPORTANCE_LABEL) as Importance[]).map((i) => ({ value: i, label: IMPORTANCE_LABEL[i] }))}
          />
        </Field>
        <Field label="Notas" hint={kind === 'allergy' ? 'Qué reacción provoca y qué hacer.' : 'Tratamiento, médico tratante, etc.'}>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        <div className="form-actions">
          {condition && (
            <DeleteButton
              onConfirm={async () => {
                await deleteRecord('conditions', condition.id)
                onClose()
              }}
            />
          )}
          <span className="spacer" />
          <button type="button" className="btn ghost" onClick={onClose}>Cancelar</button>
          <button className="btn">Guardar</button>
        </div>
      </form>
    </Sheet>
  )
}

function ContactForm({ profileId, contact, onClose }: { profileId: string; contact?: EmergencyContact; onClose: () => void }) {
  const [name, setName] = useState(contact?.name ?? '')
  const [relationship, setRelationship] = useState(contact?.relationship ?? '')
  const [phone, setPhone] = useState(contact?.phone ?? '')

  async function submit(e: FormEvent) {
    e.preventDefault()
    await saveRecord('emergency_contacts', { profile_id: profileId, name: name.trim(), relationship: orNull(relationship), phone: phone.trim() }, contact?.id)
    onClose()
  }

  return (
    <Sheet title={contact ? 'Editar contacto' : 'Contacto de emergencia'} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <Field label="Nombre">
          <input required autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. María López" />
        </Field>
        <div className="form-row">
          <Field label="Parentesco">
            <input value={relationship} onChange={(e) => setRelationship(e.target.value)} placeholder="Ej. Mamá" />
          </Field>
          <Field label="Teléfono">
            <input required type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Ej. 7000-0000" />
          </Field>
        </div>
        <div className="form-actions">
          {contact && (
            <DeleteButton
              onConfirm={async () => {
                await deleteRecord('emergency_contacts', contact.id)
                onClose()
              }}
            />
          )}
          <span className="spacer" />
          <button type="button" className="btn ghost" onClick={onClose}>Cancelar</button>
          <button className="btn">Guardar</button>
        </div>
      </form>
    </Sheet>
  )
}
