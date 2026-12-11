// Medicamentos: tratamiento, dosis, cuántas veces al día y hasta cuándo.

import { useState, type FormEvent } from 'react'
import { ProfileSwitcher } from '../components/Layout'
import { Icon } from '../components/Icon'
import { Choices, DeleteButton, Empty, Field, Sheet, orNull } from '../components/ui'
import { NeedProfile } from '../components/NeedProfile'
import { useProfileCtx } from '../lib/profile-context'
import { deleteRecord, saveRecord, useRecords } from '../lib/store'
import { daysLeft, doseTimes, formatDate, formatTime, medicationState, nextDose, todayISO } from '../lib/dates'
import type { Medication } from '../lib/types'

type Filter = 'active' | 'all'

export function MedicationsPage() {
  const { active } = useProfileCtx()
  const { data: meds } = useRecords('medications', active ? [active.id] : [])
  const [filter, setFilter] = useState<Filter>('active')
  const [editing, setEditing] = useState<Medication | 'new' | null>(null)

  if (!active) return <NeedProfile />

  const shown = meds
    .filter((m) => filter === 'all' || medicationState(m) !== 'finished')
    .sort((a, b) => (nextDose(a) ?? '99').localeCompare(nextDose(b) ?? '99'))

  return (
    <>
      <ProfileSwitcher />
      <div className="page-head">
        <div>
          <div className="eyebrow">
            <Icon name="pill" size={14} /> Medicamentos
          </div>
          <h1>Tratamientos de {active.relationship === 'self' ? 'ti' : active.full_name.split(' ')[0]}</h1>
          <p>Registra cada medicina con su dosis y frecuencia. Healty calcula las horas de cada toma del día.</p>
        </div>
        <button className="btn" onClick={() => setEditing('new')}>
          <Icon name="plus" size={18} /> Agregar medicamento
        </button>
      </div>

      <div className="row between" style={{ marginBottom: 16 }}>
        <div className="segments">
          <button className={filter === 'active' ? 'on' : ''} onClick={() => setFilter('active')}>
            En curso
          </button>
          <button className={filter === 'all' ? 'on' : ''} onClick={() => setFilter('all')}>
            Todos
          </button>
        </div>
        <span className="faint">{shown.length} medicamento(s)</span>
      </div>

      {shown.length === 0 ? (
        <Empty
          icon="pill"
          title="Sin medicamentos en curso"
          text="Agrega los tratamientos que toma este perfil para ver sus horarios de hoy."
          action={
            <button className="btn" onClick={() => setEditing('new')}>
              <Icon name="plus" size={18} /> Agregar medicamento
            </button>
          }
        />
      ) : (
        <div className="grid grid-2">
          {shown.map((m) => (
            <MedicationCard key={m.id} med={m} onClick={() => setEditing(m)} />
          ))}
        </div>
      )}

      {editing && (
        <MedicationForm
          profileId={active.id}
          med={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}

export function MedicationCard({ med, onClick }: { med: Medication; onClick?: () => void }) {
  const state = medicationState(med)
  const next = state === 'active' ? nextDose(med) : null
  const left = daysLeft(med)
  const times = doseTimes(med)

  return (
    <div className={`card ${onClick ? 'click' : ''}`} onClick={onClick}>
      <div className="row top">
        <div className={`icon-bubble ${state === 'finished' ? '' : 'violet'}`}>
          <Icon name="pill" />
        </div>
        <div className="grow">
          <div className="row between top">
            <div className="item-title">{med.name}</div>
            {state === 'active' && (
              <span className="chip teal">{left === null ? 'Continuo' : left === 0 ? 'Último día' : `${left} días más`}</span>
            )}
            {state === 'upcoming' && <span className="chip amber">Inicia {formatDate(med.start_date)}</span>}
            {state === 'finished' && <span className="chip">Terminado</span>}
          </div>
          <div className="item-sub">
            {med.dose ? `${med.dose} · ` : ''}
            {med.times_per_day === 1 ? '1 vez al día' : `${med.times_per_day} veces al día (cada ${24 / med.times_per_day} h)`}
          </div>
        </div>
      </div>
      <div className="time-pills">
        {times.map((t) => (
          <span
            key={t}
            className={`time-pill ${t === next ? 'next' : ''} ${state === 'active' && next !== null && t < next ? 'past' : ''} ${state === 'active' && next === null ? 'past' : ''}`}
          >
            {formatTime(t)}
          </span>
        ))}
      </div>
      {med.notes && <div className="faint" style={{ marginTop: 10 }}>{med.notes}</div>}
    </div>
  )
}

function MedicationForm({ profileId, med, onClose }: { profileId: string; med?: Medication; onClose: () => void }) {
  const [name, setName] = useState(med?.name ?? '')
  const [dose, setDose] = useState(med?.dose ?? '')
  const [times, setTimes] = useState(med?.times_per_day ?? 1)
  const [startTime, setStartTime] = useState(med?.start_time ?? '08:00')
  const [startDate, setStartDate] = useState(med?.start_date ?? todayISO())
  const [continuous, setContinuous] = useState(med ? med.end_date === null : false)
  const [endDate, setEndDate] = useState(med?.end_date ?? '')
  const [notes, setNotes] = useState(med?.notes ?? '')

  async function submit(e: FormEvent) {
    e.preventDefault()
    await saveRecord(
      'medications',
      {
        profile_id: profileId,
        name: name.trim(),
        dose: orNull(dose),
        times_per_day: times,
        start_time: startTime,
        start_date: startDate,
        end_date: continuous ? null : endDate,
        notes: orNull(notes),
      },
      med?.id,
    )
    onClose()
  }

  return (
    <Sheet title={med ? 'Editar medicamento' : 'Nuevo medicamento'} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <div className="form-row">
          <Field label="Medicamento">
            <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Amoxicilina" autoFocus />
          </Field>
          <Field label="Dosis">
            <input value={dose} onChange={(e) => setDose(e.target.value)} placeholder="Ej. 500 mg" />
          </Field>
        </div>

        <Field label="¿Cuántas veces al día?">
          <Choices
            value={times}
            onChange={setTimes}
            options={[1, 2, 3, 4].map((n) => ({ value: n, label: n === 1 ? '1 vez' : `${n} veces (cada ${24 / n} h)` }))}
          />
        </Field>

        <Field label="Hora de la primera toma" hint={`Tomas: ${doseTimes({ start_time: startTime, times_per_day: times }).map(formatTime).join(' · ')}`}>
          <input type="time" required value={startTime} onChange={(e) => setStartTime(e.target.value)} />
        </Field>

        <div className="form-row">
          <Field label="Desde">
            <input type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </Field>
          <Field label="Hasta">
            <input
              type="date"
              required={!continuous}
              disabled={continuous}
              min={startDate}
              value={continuous ? '' : endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </Field>
        </div>
        <label className="row faint" style={{ cursor: 'pointer' }}>
          <input type="checkbox" checked={continuous} onChange={(e) => setContinuous(e.target.checked)} />
          Tratamiento continuo (sin fecha de fin)
        </label>

        <Field label="Indicaciones">
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ej. Tomar después de comer" />
        </Field>

        <div className="form-actions">
          {med && (
            <DeleteButton
              onConfirm={async () => {
                await deleteRecord('medications', med.id)
                onClose()
              }}
            />
          )}
          <span className="spacer" />
          <button type="button" className="btn ghost" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn">Guardar</button>
        </div>
      </form>
    </Sheet>
  )
}
