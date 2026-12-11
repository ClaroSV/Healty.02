// Vacunas de los menores de edad: dosis aplicadas y próximas dosis.

import { useState, type FormEvent } from 'react'
import { ProfileSwitcher } from '../components/Layout'
import { Icon } from '../components/Icon'
import { ProfileForm } from '../components/ProfileForm'
import { NeedProfile } from '../components/NeedProfile'
import { Avatar, DeleteButton, Empty, Field, Sheet, orNull } from '../components/ui'
import { useProfileCtx } from '../lib/profile-context'
import { deleteRecord, saveRecord, useRecords } from '../lib/store'
import { ageLabel, formatDate, isMinor, relativeDay, todayISO, vaccineDue } from '../lib/dates'
import type { Vaccination } from '../lib/types'

// Sugerencias para el campo "Vacuna" (se puede escribir cualquier otra).
const COMMON_VACCINES = [
  'BCG (tuberculosis)',
  'Hepatitis B',
  'Pentavalente',
  'Hexavalente',
  'Polio (IPV)',
  'Polio oral (bOPV)',
  'Rotavirus',
  'Neumococo conjugada',
  'SPR (sarampión, paperas y rubéola)',
  'DPT (refuerzo)',
  'Varicela',
  'Hepatitis A',
  'Influenza',
  'Td / Tdap',
  'VPH (virus del papiloma humano)',
  'COVID-19',
]
const DOSES = ['1ª dosis', '2ª dosis', '3ª dosis', '4ª dosis', 'Refuerzo', 'Dosis única', 'Anual']

export function VaccinesPage() {
  const { profiles, active, setActiveId } = useProfileCtx()
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<Vaccination | 'new' | null>(null)

  const minors = profiles.filter((p) => isMinor(p.birth_date))
  // Si el perfil activo es un adulto, se muestra el primer menor de la familia.
  const child = active && isMinor(active.birth_date) ? active : minors[0]
  const { data: vaccines } = useRecords('vaccinations', child ? [child.id] : [])

  if (profiles.length === 0) return <NeedProfile />

  const upcoming = vaccines
    .filter((v) => v.next_date)
    .sort((a, b) => a.next_date!.localeCompare(b.next_date!))
  const history = [...vaccines].sort((a, b) => b.applied_date.localeCompare(a.applied_date))
  const overdue = upcoming.filter((v) => vaccineDue(v) === 'overdue').length

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">
            <Icon name="syringe" size={14} /> Vacunas · menores de edad
          </div>
          <h1>Cartilla de vacunación</h1>
          <p>Lleva el control de las vacunas de tus hijos: qué dosis ya recibieron y cuándo les toca la siguiente.</p>
        </div>
        {child && (
          <button className="btn" onClick={() => setEditing('new')}>
            <Icon name="plus" size={18} /> Registrar vacuna
          </button>
        )}
      </div>

      {minors.length === 0 ? (
        <Empty
          icon="baby"
          title="Aún no hay menores en tu familia"
          text="Agrega el perfil de tu hijo o hija con su fecha de nacimiento para llevar su cartilla de vacunación."
          action={
            <button className="btn" onClick={() => setAdding(true)}>
              <Icon name="plus" size={18} /> Agregar menor de edad
            </button>
          }
        />
      ) : (
        child && (
          <>
            <ProfileSwitcher onlyMinors selectedId={child.id} />

            <div className="card" style={{ marginBottom: 18 }}>
              <div className="row">
                <Avatar name={child.full_name} kid large />
                <div className="grow">
                  <div className="item-title" style={{ fontSize: 19 }}>{child.full_name}</div>
                  <div className="item-sub">
                    {ageLabel(child.birth_date)} · nació el {formatDate(child.birth_date)}
                  </div>
                </div>
                <div className="stat" style={{ textAlign: 'right' }}>
                  <strong>{vaccines.length}</strong>
                  <span>dosis registradas</span>
                </div>
              </div>
            </div>

            {overdue > 0 && (
              <div className="notice coral" style={{ marginBottom: 18 }}>
                <Icon name="alert" />
                <div>
                  <b>{overdue === 1 ? 'Hay 1 dosis atrasada.' : `Hay ${overdue} dosis atrasadas.`}</b> Consulta con su pediatra o
                  unidad de salud para ponerse al día.
                </div>
              </div>
            )}

            <section className="section" style={{ marginTop: 0 }}>
              <div className="section-title">
                Próximas dosis <span>{upcoming.length}</span>
              </div>
              {upcoming.length === 0 ? (
                <p className="faint">Cuando registres una vacuna con fecha de próxima dosis, aparecerá aquí.</p>
              ) : (
                <div className="grid grid-2">
                  {upcoming.map((v) => {
                    const due = vaccineDue(v)
                    return (
                      <div key={v.id} className="card tight click" onClick={() => setEditing(v)}>
                        <div className="row">
                          <div className={`icon-bubble ${due === 'overdue' ? 'coral' : due === 'soon' ? 'amber' : ''}`}>
                            <Icon name="clock" />
                          </div>
                          <div className="grow">
                            <div className="item-title">{v.vaccine}</div>
                            <div className="item-sub">Siguiente dosis: {formatDate(v.next_date!)}</div>
                          </div>
                          <span className={`chip ${due === 'overdue' ? 'coral' : due === 'soon' ? 'amber' : 'teal'}`}>
                            {due === 'overdue' ? 'Atrasada' : relativeDay(v.next_date!)}
                          </span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>

            <section className="section">
              <div className="section-title">
                Historial <span>{history.length}</span>
              </div>
              {history.length === 0 ? (
                <Empty
                  icon="syringe"
                  title="Sin vacunas registradas"
                  text="Copia las dosis de su tarjeta de vacunación para tenerlas siempre a mano."
                  action={
                    <button className="btn" onClick={() => setEditing('new')}>
                      <Icon name="plus" size={18} /> Registrar vacuna
                    </button>
                  }
                />
              ) : (
                <div className="stack">
                  {history.map((v) => (
                    <div key={v.id} className="card tight click" onClick={() => setEditing(v)}>
                      <div className="row">
                        <div className="icon-bubble">
                          <Icon name="check" />
                        </div>
                        <div className="grow">
                          <div className="item-title">{v.vaccine}</div>
                          <div className="item-sub">
                            {formatDate(v.applied_date)}
                            {v.place ? ` · ${v.place}` : ''}
                          </div>
                        </div>
                        <span className="chip violet">{v.dose}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )
      )}

      {adding && (
        <ProfileForm defaultRelationship="child" onClose={() => setAdding(false)} onSaved={(p) => setActiveId(p.id)} />
      )}
      {editing && child && (
        <VaccineForm
          profileId={child.id}
          minDate={child.birth_date}
          vaccine={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}

function VaccineForm({
  profileId,
  minDate,
  vaccine,
  onClose,
}: {
  profileId: string
  minDate: string
  vaccine?: Vaccination
  onClose: () => void
}) {
  const [name, setName] = useState(vaccine?.vaccine ?? '')
  const [dose, setDose] = useState(vaccine?.dose ?? DOSES[0])
  const [applied, setApplied] = useState(vaccine?.applied_date ?? todayISO())
  const [next, setNext] = useState(vaccine?.next_date ?? '')
  const [place, setPlace] = useState(vaccine?.place ?? '')

  async function submit(e: FormEvent) {
    e.preventDefault()
    await saveRecord(
      'vaccinations',
      {
        profile_id: profileId,
        vaccine: name.trim(),
        dose,
        applied_date: applied,
        next_date: orNull(next),
        place: orNull(place),
      },
      vaccine?.id,
    )
    onClose()
  }

  return (
    <Sheet title={vaccine ? 'Editar vacuna' : 'Registrar vacuna'} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <Field label="Vacuna" hint="Elige una de la lista o escribe el nombre que aparece en su tarjeta.">
          <input required list="vaccine-list" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Pentavalente" autoFocus />
          <datalist id="vaccine-list">
            {COMMON_VACCINES.map((v) => (
              <option key={v} value={v} />
            ))}
          </datalist>
        </Field>

        <div className="form-row">
          <Field label="Dosis">
            <select value={dose} onChange={(e) => setDose(e.target.value)}>
              {DOSES.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </Field>
          <Field label="Fecha de aplicación">
            <input type="date" required min={minDate} max={todayISO()} value={applied} onChange={(e) => setApplied(e.target.value)} />
          </Field>
        </div>

        <div className="form-row">
          <Field label="Próxima dosis" hint="Opcional: la fecha que te indicaron.">
            <input type="date" min={applied} value={next} onChange={(e) => setNext(e.target.value)} />
          </Field>
          <Field label="Lugar">
            <input value={place} onChange={(e) => setPlace(e.target.value)} placeholder="Ej. Unidad de salud" />
          </Field>
        </div>

        <div className="form-actions">
          {vaccine && (
            <DeleteButton
              onConfirm={async () => {
                await deleteRecord('vaccinations', vaccine.id)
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
