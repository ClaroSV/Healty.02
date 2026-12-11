// Ficha médica: se arma sola con todo lo registrado del paciente (datos,
// alergias, padecimientos, tratamientos, vacunas, citas y recetas leídas).
// Lista para mostrar en consulta o imprimir / guardar como PDF.

import { Link } from 'react-router-dom'
import { ProfileSwitcher } from '../components/Layout'
import { Icon, type IconName } from '../components/Icon'
import { NeedProfile } from '../components/NeedProfile'
import { Avatar } from '../components/ui'
import { useProfileCtx } from '../lib/profile-context'
import { useRecords } from '../lib/store'
import { ageLabel, appointmentDate, doseTimes, formatDate, formatTime, isMinor, medicationState, todayISO, vaccineDue } from '../lib/dates'
import { CONDITION_KIND_LABEL, CONDITION_STATUS_LABEL, IMPORTANCE_LABEL, RELATIONSHIP_LABEL } from '../lib/types'
import type { ReactNode } from 'react'

function Block({ icon, title, children, empty }: { icon: IconName; title: string; children: ReactNode; empty?: boolean }) {
  return (
    <section className="card ficha-block">
      <h2>
        <Icon name={icon} size={16} /> {title}
      </h2>
      {empty ? <p className="faint">Sin registros.</p> : children}
    </section>
  )
}

export function RecordPage() {
  const { active } = useProfileCtx()
  const ids = active ? [active.id] : []
  const { data: conditions } = useRecords('conditions', ids)
  const { data: contacts } = useRecords('emergency_contacts', ids)
  const { data: meds } = useRecords('medications', ids)
  const { data: vaccines } = useRecords('vaccinations', ids)
  const { data: appts } = useRecords('appointments', ids)
  const { data: docs } = useRecords('documents', ids)

  if (!active) return <NeedProfile />

  const allergies = conditions.filter((c) => c.kind === 'allergy')
  const others = conditions.filter((c) => c.kind !== 'allergy')
  const activeMeds = meds.filter((m) => medicationState(m) !== 'finished')
  const pastMeds = meds.filter((m) => medicationState(m) === 'finished')
  const docById = new Map(docs.map((d) => [d.id, d]))
  const sortedAppts = [...appts].sort((a, b) => appointmentDate(b).getTime() - appointmentDate(a).getTime())
  const sortedDocs = [...docs].sort((a, b) => (b.issued_date ?? '').localeCompare(a.issued_date ?? ''))
  const doctors = [...new Set([...docs.map((d) => d.doctor), ...appts.map((a) => a.doctor)].filter(Boolean))]

  return (
    <>
      <ProfileSwitcher />
      <div className="page-head">
        <div>
          <div className="eyebrow">
            <Icon name="file" size={14} /> Ficha médica
          </div>
          <h1>Ficha de {active.full_name}</h1>
          <p>Se actualiza sola con cada medicamento, vacuna, cita y receta que registras. Muéstrala en consulta o imprímela.</p>
        </div>
        <div className="row no-print">
          <Link to="/recetas" className="btn ghost">
            <Icon name="scan" size={18} /> Leer receta
          </Link>
          <button className="btn" onClick={() => window.print()}>
            <Icon name="print" size={18} /> Imprimir / PDF
          </button>
        </div>
      </div>

      <div className="sheet-doc">
        <section className="card">
          <div className="row">
            <Avatar name={active.full_name} kid={isMinor(active.birth_date)} large />
            <div className="grow">
              <div className="item-title" style={{ fontSize: 21 }}>{active.full_name}</div>
              <div className="item-sub">
                {RELATIONSHIP_LABEL[active.relationship]} · {ageLabel(active.birth_date)} · nació el {formatDate(active.birth_date)}
              </div>
            </div>
          </div>
          <div className="divider" />
          <div className="ficha-kv">
            <div><span>Tipo de sangre</span><b style={{ color: 'var(--coral)' }}>{active.blood_type ?? 'No indicado'}</b></div>
            <div><span>Peso</span><b>{active.weight_kg ? `${active.weight_kg} kg` : '—'}</b></div>
            <div><span>Estatura</span><b>{active.height_cm ? `${active.height_cm} cm` : '—'}</b></div>
            <div>
              <span>IMC</span>
              <b>{active.weight_kg && active.height_cm && !isMinor(active.birth_date) ? (active.weight_kg / (active.height_cm / 100) ** 2).toFixed(1) : '—'}</b>
            </div>
            <div><span>Documentos</span><b>{docs.length}</b></div>
            <div><span>Médicos tratantes</span><b>{doctors.length}</b></div>
          </div>
          {active.notes && <p className="muted" style={{ marginTop: 14, fontSize: 14 }}>{active.notes}</p>}
        </section>

        <Block icon="alert" title="Alergias" empty={allergies.length === 0}>
          <div className="chips">
            {allergies.map((a) => (
              <span key={a.id} className={`chip ${a.importance === 'high' ? 'coral' : 'amber'}`}>
                {a.name}
                {a.notes ? ` — ${a.notes}` : ''}
              </span>
            ))}
          </div>
        </Block>

        <Block icon="heart" title="Padecimientos y antecedentes" empty={others.length === 0}>
          <table className="ficha-table">
            <thead>
              <tr><th>Padecimiento</th><th>Tipo</th><th>Estado</th><th>Importancia</th></tr>
            </thead>
            <tbody>
              {others.map((c) => (
                <tr key={c.id}>
                  <td><b>{c.name}</b>{c.notes && <div className="faint">{c.notes}</div>}</td>
                  <td>{CONDITION_KIND_LABEL[c.kind]}</td>
                  <td>{CONDITION_STATUS_LABEL[c.status]}</td>
                  <td>{IMPORTANCE_LABEL[c.importance]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Block>

        <Block icon="pill" title="Tratamiento actual" empty={activeMeds.length === 0}>
          <table className="ficha-table">
            <thead>
              <tr><th>Medicamento</th><th>Dosis</th><th>Horario</th><th>Periodo</th><th>Origen</th></tr>
            </thead>
            <tbody>
              {activeMeds.map((m) => {
                const doc = m.source_document_id ? docById.get(m.source_document_id) : undefined
                return (
                  <tr key={m.id}>
                    <td><b>{m.name}</b>{m.notes && <div className="faint">{m.notes}</div>}</td>
                    <td>{m.dose ?? '—'}</td>
                    <td>{doseTimes(m).map(formatTime).join(', ')}</td>
                    <td>{formatDate(m.start_date)} → {m.end_date ? formatDate(m.end_date) : 'continuo'}</td>
                    <td>{doc ? <span className="chip teal">Receta{doc.doctor ? ` · ${doc.doctor}` : ''}</span> : <span className="chip">Manual</span>}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </Block>

        {pastMeds.length > 0 && (
          <Block icon="clock" title="Tratamientos anteriores">
            <div className="chips">
              {pastMeds.map((m) => (
                <span key={m.id} className="chip">
                  {m.name} · hasta {formatDate(m.end_date!)}
                </span>
              ))}
            </div>
          </Block>
        )}

        {(isMinor(active.birth_date) || vaccines.length > 0) && (
          <Block icon="syringe" title="Vacunas" empty={vaccines.length === 0}>
            <table className="ficha-table">
              <thead>
                <tr><th>Vacuna</th><th>Dosis</th><th>Aplicada</th><th>Próxima</th></tr>
              </thead>
              <tbody>
                {[...vaccines].sort((a, b) => a.applied_date.localeCompare(b.applied_date)).map((v) => (
                  <tr key={v.id}>
                    <td><b>{v.vaccine}</b></td>
                    <td>{v.dose}</td>
                    <td>{formatDate(v.applied_date)}</td>
                    <td>
                      {v.next_date ? (
                        <span className={vaccineDue(v) === 'overdue' ? 'chip coral' : ''}>{formatDate(v.next_date)}</span>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Block>
        )}

        <Block icon="file" title="Recetas y documentos" empty={sortedDocs.length === 0}>
          <table className="ficha-table">
            <thead>
              <tr><th>Fecha</th><th>Documento</th><th>Médico</th><th>Diagnóstico</th></tr>
            </thead>
            <tbody>
              {sortedDocs.map((d) => (
                <tr key={d.id}>
                  <td>{d.issued_date ? formatDate(d.issued_date) : '—'}</td>
                  <td><b>{d.title}</b>{d.summary && <div className="faint">{d.summary}</div>}</td>
                  <td>{d.doctor ?? '—'}{d.specialty && <div className="faint">{d.specialty}</div>}</td>
                  <td>{d.diagnosis ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Block>

        <Block icon="calendar" title="Citas médicas" empty={sortedAppts.length === 0}>
          <table className="ficha-table">
            <thead>
              <tr><th>Fecha</th><th>Motivo</th><th>Médico</th><th>Lugar</th></tr>
            </thead>
            <tbody>
              {sortedAppts.map((a) => (
                <tr key={a.id}>
                  <td>{formatDate(a.date)} · {formatTime(a.time)}</td>
                  <td><b>{a.title}</b></td>
                  <td>{a.doctor ?? '—'}</td>
                  <td>{a.place ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Block>

        <Block icon="phone" title="Contactos de emergencia" empty={contacts.length === 0}>
          <div className="chips">
            {contacts.map((c) => (
              <span key={c.id} className="chip">
                {c.name}{c.relationship ? ` (${c.relationship})` : ''} · {c.phone}
              </span>
            ))}
          </div>
        </Block>

        <p className="faint" style={{ textAlign: 'center' }}>
          Ficha generada por Healty el {formatDate(todayISO())}. La información la registra el
          paciente o su familia; no sustituye el expediente clínico.
        </p>
      </div>
    </>
  )
}
