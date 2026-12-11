// Recetas y documentos: se toma una foto, Claude la lee, el usuario revisa y
// al guardar se crean los medicamentos y el diagnóstico en el historial.

import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ProfileSwitcher } from '../components/Layout'
import { Icon } from '../components/Icon'
import { NeedProfile } from '../components/NeedProfile'
import { Choices, DeleteButton, Empty, Field, Sheet } from '../components/ui'
import { useProfileCtx } from '../lib/profile-context'
import { deleteRecord, useRecords } from '../lib/store'
import { supabaseReady } from '../lib/supabase'
import { prepareFile, readDocument, reviewFromReading, saveReviewed, type PreparedFile, type ReviewData } from '../lib/scan'
import { doseTimes, formatDate, formatTime } from '../lib/dates'
import { DOCUMENT_KIND_LABEL, type DocumentKind, type MedicalDocument, type PrescriptionReading, type Profile } from '../lib/types'

type Step =
  | { name: 'idle' }
  | { name: 'reading'; file: PreparedFile }
  | { name: 'review'; file: PreparedFile | null; reading: PrescriptionReading | null; review: ReviewData; error?: string }

export function DocumentsPage() {
  const { active, profiles } = useProfileCtx()
  const { data: docs } = useRecords('documents', active ? [active.id] : [])
  const [step, setStep] = useState<Step>({ name: 'idle' })
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const [viewing, setViewing] = useState<MedicalDocument | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  if (!active) return <NeedProfile />

  async function onFile(f: File | undefined) {
    if (!f || !active) return
    setError(null)
    setDone(null)
    try {
      const file = await prepareFile(f)
      if (!supabaseReady) {
        // Sin servidor: se guarda el documento y los datos se llenan a mano.
        setStep({ name: 'review', file, reading: null, review: reviewFromReading(null, active.id), error: 'La lectura automática aún no está conectada: llena los datos a mano.' })
        return
      }
      setStep({ name: 'reading', file })
      const reading = await readDocument(file)
      setStep({ name: 'review', file, reading, review: reviewFromReading(reading, active.id) })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo leer el documento.')
      setStep({ name: 'idle' })
    } finally {
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const sorted = [...docs].sort((a, b) => (b.issued_date ?? b.created_at).localeCompare(a.issued_date ?? a.created_at))

  return (
    <>
      <ProfileSwitcher />
      <div className="page-head">
        <div>
          <div className="eyebrow">
            <Icon name="scan" size={14} /> Recetas y documentos
          </div>
          <h1>Lee una receta con tu cámara</h1>
          <p>
            Toma una foto de la receta o de la caja del medicamento. Healty lee el médico, el diagnóstico y cada medicina
            con su dosis, y lo guarda en el historial de {active.relationship === 'self' ? 'tu perfil' : active.full_name.split(' ')[0]}.
          </p>
        </div>
        <Link to="/ficha" className="btn ghost">
          <Icon name="file" size={18} /> Ver ficha médica
        </Link>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*,application/pdf"
        hidden
        onChange={(e) => onFile(e.target.files?.[0])}
      />

      {step.name === 'reading' ? (
        <div className="scan-box busy">
          {step.file.preview && <img src={step.file.preview} alt="" className="scan-preview" />}
          <div className="spinner" />
          <h3>Leyendo el documento…</h3>
          <p className="muted">Claude está buscando médico, diagnóstico y medicamentos. Tarda unos segundos.</p>
        </div>
      ) : (
        <button className="scan-box" onClick={() => inputRef.current?.click()}>
          <div className="icon-bubble">
            <Icon name="scan" size={26} />
          </div>
          <h3>Tomar foto o subir receta</h3>
          <p className="muted">En el celular se abre la cámara. También acepta imágenes y PDF.</p>
        </button>
      )}

      {!supabaseReady && (
        <div className="notice" style={{ marginTop: 14 }}>
          <Icon name="alert" />
          <div>
            La lectura con IA se activa al conectar Supabase (Edge Function <code>read-prescription</code>). Mientras
            tanto puedes guardar la foto y llenar los datos a mano.
          </div>
        </div>
      )}
      {error && (
        <div className="notice coral" style={{ marginTop: 14 }}>
          <Icon name="alert" />
          <div>{error}</div>
        </div>
      )}
      {done && (
        <div className="notice teal" style={{ marginTop: 14 }}>
          <Icon name="check" />
          <div>{done}</div>
        </div>
      )}

      <section className="section">
        <div className="section-title">
          Historial de documentos <span>{sorted.length}</span>
        </div>
        {sorted.length === 0 ? (
          <Empty icon="file" title="Aún no hay documentos" text="Las recetas que leas quedan aquí, con su foto y lo que se extrajo de ellas." />
        ) : (
          <div className="grid grid-2">
            {sorted.map((d) => (
              <div key={d.id} className="card tight click" onClick={() => setViewing(d)}>
                <div className="row top">
                  {d.image ? <img src={d.image} alt="" className="doc-thumb" /> : <div className="doc-thumb icon-bubble"><Icon name="file" /></div>}
                  <div className="grow">
                    <div className="item-title">{d.title}</div>
                    <div className="item-sub">
                      {d.issued_date ? formatDate(d.issued_date) : 'Sin fecha'}
                      {d.doctor ? ` · ${d.doctor}` : ''}
                    </div>
                    <div className="chips" style={{ marginTop: 8 }}>
                      <span className="chip">{DOCUMENT_KIND_LABEL[d.kind]}</span>
                      {d.extracted && (
                        <span className="chip teal">
                          <Icon name="sparkle" size={12} /> Leído con IA
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {step.name === 'review' && (
        <ReviewSheet
          step={step}
          profiles={profiles}
          onChange={(review) => setStep({ ...step, review })}
          onClose={() => setStep({ name: 'idle' })}
          onSaved={(msg) => {
            setStep({ name: 'idle' })
            setDone(msg)
          }}
        />
      )}
      {viewing && <DocumentSheet doc={viewing} onClose={() => setViewing(null)} />}
    </>
  )
}

function ReviewSheet({
  step,
  profiles,
  onChange,
  onClose,
  onSaved,
}: {
  step: Extract<Step, { name: 'review' }>
  profiles: Profile[]
  onChange: (r: ReviewData) => void
  onClose: () => void
  onSaved: (msg: string) => void
}) {
  const r = step.review
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const set = <K extends keyof ReviewData>(k: K, v: ReviewData[K]) => onChange({ ...r, [k]: v })
  const setMed = (i: number, patch: Partial<ReviewData['medications'][number]>) =>
    set('medications', r.medications.map((m, j) => (j === i ? { ...m, ...patch } : m)))

  async function save() {
    setSaving(true)
    setSaveError(null)
    try {
      const res = await saveReviewed(r, step.file, step.reading)
      const who = profiles.find((p) => p.id === r.profileId)?.full_name ?? ''
      const parts = [
        'Documento guardado',
        res.medications > 0 && `${res.medications} medicamento(s) agregado(s)`,
        res.diagnosis && 'diagnóstico agregado a sus padecimientos',
      ].filter(Boolean)
      onSaved(`${parts.join(', ')} en el historial de ${who}.`)
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'No se pudo guardar.')
      setSaving(false)
    }
  }

  return (
    <Sheet title="Revisa lo que se leyó" onClose={onClose}>
      <div className="form">
        {step.error && (
          <div className="notice">
            <Icon name="alert" />
            <div>{step.error}</div>
          </div>
        )}
        {step.reading && (
          <div className="notice teal">
            <Icon name="sparkle" />
            <div>{step.reading.summary} Revisa cada dato antes de guardar: la lectura puede equivocarse con letra a mano.</div>
          </div>
        )}
        {step.file?.preview && <img src={step.file.preview} alt="Documento" className="review-image" />}

        {profiles.length > 1 && (
          <Field label="¿De quién es este documento?" hint={step.reading?.patient_name ? `En el documento dice: ${step.reading.patient_name}` : undefined}>
            <select value={r.profileId} onChange={(e) => set('profileId', e.target.value)}>
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name}
                </option>
              ))}
            </select>
          </Field>
        )}

        <Field label="Tipo de documento">
          <Choices
            value={r.kind}
            onChange={(k) => set('kind', k)}
            options={(Object.keys(DOCUMENT_KIND_LABEL) as DocumentKind[]).map((k) => ({ value: k, label: DOCUMENT_KIND_LABEL[k] }))}
          />
        </Field>
        <Field label="Título">
          <input value={r.title} onChange={(e) => set('title', e.target.value)} />
        </Field>
        <div className="form-row">
          <Field label="Médico">
            <input value={r.doctor} onChange={(e) => set('doctor', e.target.value)} placeholder="Opcional" />
          </Field>
          <Field label="Especialidad">
            <input value={r.specialty} onChange={(e) => set('specialty', e.target.value)} placeholder="Opcional" />
          </Field>
        </div>
        <div className="form-row">
          <Field label="Fecha del documento">
            <input type="date" value={r.issued_date} onChange={(e) => set('issued_date', e.target.value)} />
          </Field>
          <Field label="Diagnóstico">
            <input value={r.diagnosis} onChange={(e) => set('diagnosis', e.target.value)} placeholder="Opcional" />
          </Field>
        </div>
        {r.diagnosis.trim() && (
          <label className="row faint" style={{ cursor: 'pointer' }}>
            <input type="checkbox" checked={r.addDiagnosis} onChange={(e) => set('addDiagnosis', e.target.checked)} />
            Agregar el diagnóstico a sus padecimientos
          </label>
        )}

        <div className="section-title" style={{ margin: '8px 0 0' }}>
          Medicamentos <span>{r.medications.filter((m) => m.include).length} se agregarán</span>
        </div>
        {r.medications.map((m, i) => (
          <div key={i} className={`card tight review-med ${m.include ? '' : 'off'}`}>
            <label className="row" style={{ cursor: 'pointer', marginBottom: 10 }}>
              <input type="checkbox" checked={m.include} onChange={(e) => setMed(i, { include: e.target.checked })} />
              <b className="grow">{m.name || 'Medicamento'}</b>
            </label>
            {m.include && (
              <div className="form">
                <div className="form-row">
                  <Field label="Nombre">
                    <input value={m.name} onChange={(e) => setMed(i, { name: e.target.value })} />
                  </Field>
                  <Field label="Dosis">
                    <input value={m.dose} onChange={(e) => setMed(i, { dose: e.target.value })} />
                  </Field>
                </div>
                <Field label="Veces al día" hint={`Tomas: ${doseTimes(m).map(formatTime).join(' · ')}`}>
                  <Choices value={m.times_per_day} onChange={(n) => setMed(i, { times_per_day: n })} options={[1, 2, 3, 4].map((n) => ({ value: n, label: `${n}×` }))} />
                </Field>
                <div className="form-row">
                  <Field label="Primera toma">
                    <input type="time" value={m.start_time} onChange={(e) => setMed(i, { start_time: e.target.value })} />
                  </Field>
                  <Field label="Días de tratamiento" hint="Vacío = continuo">
                    <input type="number" min="1" value={m.duration_days} onChange={(e) => setMed(i, { duration_days: e.target.value })} />
                  </Field>
                </div>
                <Field label="Indicaciones">
                  <input value={m.instructions} onChange={(e) => setMed(i, { instructions: e.target.value })} />
                </Field>
              </div>
            )}
          </div>
        ))}
        <button
          type="button"
          className="btn ghost small"
          style={{ alignSelf: 'flex-start' }}
          onClick={() =>
            set('medications', [
              ...r.medications,
              { include: true, name: '', dose: '', times_per_day: 1, start_time: '08:00', duration_days: '', instructions: '' },
            ])
          }
        >
          <Icon name="plus" size={15} /> Agregar otro medicamento
        </button>

        <Field label="Notas">
          <textarea value={r.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Reposo, próxima cita, exámenes…" />
        </Field>

        {saveError && <div className="notice coral"><Icon name="alert" /><div>{saveError}</div></div>}

        <div className="form-actions">
          <button type="button" className="btn ghost" onClick={onClose}>
            Descartar
          </button>
          <button className="btn" disabled={saving} onClick={save}>
            <Icon name="check" size={18} /> Guardar en el historial
          </button>
        </div>
      </div>
    </Sheet>
  )
}

function DocumentSheet({ doc, onClose }: { doc: MedicalDocument; onClose: () => void }) {
  const { data: meds } = useRecords('medications', [doc.profile_id])
  const linked = meds.filter((m) => m.source_document_id === doc.id)
  return (
    <Sheet title={doc.title} onClose={onClose}>
      <div className="stack">
        {doc.image && <img src={doc.image} alt="Documento" className="review-image" />}
        <div className="chips">
          <span className="chip">{DOCUMENT_KIND_LABEL[doc.kind]}</span>
          {doc.issued_date && <span className="chip">{formatDate(doc.issued_date)}</span>}
          {doc.doctor && <span className="chip"><Icon name="doctor" size={12} /> {doc.doctor}</span>}
          {doc.specialty && <span className="chip">{doc.specialty}</span>}
        </div>
        {doc.summary && <p className="muted" style={{ lineHeight: 1.5 }}>{doc.summary}</p>}
        {doc.diagnosis && (
          <div>
            <div className="faint">Diagnóstico</div>
            <div className="item-title">{doc.diagnosis}</div>
          </div>
        )}
        {linked.length > 0 && (
          <div>
            <div className="faint" style={{ marginBottom: 6 }}>Medicamentos registrados desde este documento</div>
            <div className="stack">
              {linked.map((m) => (
                <div key={m.id} className="row">
                  <div className="icon-bubble violet"><Icon name="pill" /></div>
                  <div className="grow">
                    <div className="item-title">{m.name}</div>
                    <div className="item-sub">{[m.dose, `${m.times_per_day}× al día`].filter(Boolean).join(' · ')}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        {doc.notes && <p className="faint">{doc.notes}</p>}
        <div className="form-actions">
          <DeleteButton
            label="Eliminar documento"
            onConfirm={async () => {
              await deleteRecord('documents', doc.id)
              onClose()
            }}
          />
          <span className="spacer" />
          <button className="btn ghost" onClick={onClose}>Cerrar</button>
        </div>
      </div>
    </Sheet>
  )
}
