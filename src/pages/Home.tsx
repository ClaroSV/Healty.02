// Inicio: qué es Healty y el resumen del día de toda la familia.

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon, type IconName } from '../components/Icon'
import { ProfileForm } from '../components/ProfileForm'
import { Avatar } from '../components/ui'
import { useProfileCtx } from '../lib/profile-context'
import { useRecords } from '../lib/store'
import { loadDemoData } from '../lib/demo'
import { appointmentDate, formatDate, formatTime, isMinor, medicationState, nextDose, relativeDay, vaccineDue } from '../lib/dates'
import { AppointmentCard } from './Appointments'

const FEATURES: { icon: IconName; tone: string; title: string; text: string; to: string }[] = [
  { icon: 'pill', tone: 'violet', title: 'Medicamentos', text: 'Dosis, frecuencia y las horas exactas de cada toma del día.', to: '/medicamentos' },
  { icon: 'syringe', tone: '', title: 'Vacunas de los niños', text: 'La cartilla de vacunación de tus hijos con avisos de dosis atrasadas.', to: '/vacunas' },
  { icon: 'calendar', tone: 'amber', title: 'Citas médicas', text: 'Recordatorios un día y una hora antes, y enlace a tu calendario.', to: '/citas' },
  { icon: 'scan', tone: '', title: 'Lector de recetas', text: 'Toma foto a una receta y Healty guarda sola cada medicina, el médico y el diagnóstico.', to: '/recetas' },
  { icon: 'file', tone: 'violet', title: 'Ficha médica', text: 'Se arma sola con todo lo registrado. Muéstrala en consulta o imprímela.', to: '/ficha' },
  { icon: 'heart', tone: 'coral', title: 'Información médica', text: 'Alergias, padecimientos, tipo de sangre y contactos de emergencia.', to: '/perfil' },
]

export function HomePage() {
  const { profiles, setActiveId, loading } = useProfileCtx()
  const [creating, setCreating] = useState(false)
  const ids = profiles.map((p) => p.id)
  const { data: meds } = useRecords('medications', ids)
  const { data: appts } = useRecords('appointments', ids)
  const { data: vaccines } = useRecords('vaccinations', ids)

  if (loading) return null
  const byId = new Map(profiles.map((p) => [p.id, p]))
  const hasData = profiles.length > 0

  const todayDoses = meds
    .filter((m) => medicationState(m) === 'active')
    .map((m) => ({ med: m, next: nextDose(m) }))
    .filter((x) => x.next)
    .sort((a, b) => a.next!.localeCompare(b.next!))
  const nextAppts = appts
    .filter((a) => appointmentDate(a).getTime() >= Date.now())
    .sort((a, b) => appointmentDate(a).getTime() - appointmentDate(b).getTime())
    .slice(0, 2)
  const dueVaccines = vaccines
    .filter((v) => ['overdue', 'soon'].includes(vaccineDue(v)))
    .sort((a, b) => a.next_date!.localeCompare(b.next_date!))

  return (
    <>
      <section className="hero">
        <svg className="hero-art" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2">
          <path d="M12 21s-7.5-4.6-9.4-9.5C1.3 8 3.4 4.5 7 4.5c2 0 3.6 1.1 5 2.8 1.4-1.7 3-2.8 5-2.8 3.6 0 5.7 3.5 4.4 7-1.9 4.9-9.4 9.5-9.4 9.5ZM7.5 12h2.2l1.4-2.5 2 5 1.4-2.5h2" />
        </svg>
        <div className="eyebrow">
          <Icon name="shield" size={14} /> Historial médico familiar
        </div>
        <h1>
          La salud de toda tu familia, <em>siempre a mano</em>.
        </h1>
        <p>
          Healty guarda los medicamentos, las vacunas de tus hijos y las citas médicas de cada persona de tu casa, y te
          recuerda lo que toca hoy. En una emergencia, su información está lista para quien la necesite.
        </p>
        <div className="actions">
          {hasData ? (
            <Link className="btn" to="/perfil">
              <Icon name="heart" size={18} /> Ver mi información
            </Link>
          ) : (
            <>
              <button className="btn" onClick={() => setCreating(true)}>
                <Icon name="plus" size={18} /> Crear mi perfil
              </button>
              <button className="btn ghost" onClick={async () => setActiveId(await loadDemoData())}>
                Ver con datos de ejemplo
              </button>
            </>
          )}
        </div>
      </section>

      {hasData && (
        <>
          <section className="section">
            <div className="section-title">
              Tu familia <span>{profiles.length} perfil(es)</span>
            </div>
            <div className="grid grid-3">
              {profiles.map((p) => (
                <Link key={p.id} to="/perfil" className="card tight click" style={{ color: 'inherit' }} onClick={() => setActiveId(p.id)}>
                  <div className="row">
                    <Avatar name={p.full_name} kid={isMinor(p.birth_date)} />
                    <div className="grow">
                      <div className="item-title">{p.relationship === 'self' ? `${p.full_name} (yo)` : p.full_name}</div>
                      <div className="item-sub">
                        {meds.filter((m) => m.profile_id === p.id && medicationState(m) === 'active').length} medicamento(s) ·{' '}
                        {appts.filter((a) => a.profile_id === p.id && appointmentDate(a).getTime() >= Date.now()).length} cita(s)
                      </div>
                    </div>
                    <Icon name="chevron" size={18} />
                  </div>
                </Link>
              ))}
            </div>
          </section>

          <div className="grid grid-2 section">
            <section>
              <div className="section-title">
                Próximas tomas de hoy <Link to="/medicamentos" className="faint">Ver todo</Link>
              </div>
              {todayDoses.length === 0 ? (
                <p className="faint">No quedan tomas pendientes hoy.</p>
              ) : (
                <div className="stack">
                  {todayDoses.slice(0, 4).map(({ med, next }) => (
                    <div key={med.id} className="card tight">
                      <div className="row">
                        <div className="icon-bubble violet"><Icon name="pill" /></div>
                        <div className="grow">
                          <div className="item-title">{med.name}</div>
                          <div className="item-sub">
                            {byId.get(med.profile_id)?.full_name.split(' ')[0]}
                            {med.dose ? ` · ${med.dose}` : ''}
                          </div>
                        </div>
                        <span className="time-pill next">{formatTime(next!)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section>
              <div className="section-title">
                Próximas citas <Link to="/citas" className="faint">Ver todo</Link>
              </div>
              {nextAppts.length === 0 ? (
                <p className="faint">No hay citas próximas.</p>
              ) : (
                <div className="stack">
                  {nextAppts.map((a) => (
                    <AppointmentCard key={a.id} appt={a} profile={byId.get(a.profile_id)} />
                  ))}
                </div>
              )}
            </section>
          </div>

          {dueVaccines.length > 0 && (
            <section className="section">
              <div className="section-title">
                Vacunas pendientes <Link to="/vacunas" className="faint">Ver cartilla</Link>
              </div>
              <div className="grid grid-2">
                {dueVaccines.map((v) => {
                  const overdue = vaccineDue(v) === 'overdue'
                  return (
                    <div key={v.id} className="card tight">
                      <div className="row">
                        <div className={`icon-bubble ${overdue ? 'coral' : 'amber'}`}><Icon name="syringe" /></div>
                        <div className="grow">
                          <div className="item-title">{v.vaccine}</div>
                          <div className="item-sub">
                            {byId.get(v.profile_id)?.full_name.split(' ')[0]} · {formatDate(v.next_date!)}
                          </div>
                        </div>
                        <span className={`chip ${overdue ? 'coral' : 'amber'}`}>{overdue ? 'Atrasada' : relativeDay(v.next_date!)}</span>
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>
          )}
        </>
      )}

      <section className="section">
        <div className="section-title">¿Qué puedes hacer con Healty?</div>
        <div className="grid grid-3">
          {FEATURES.map((f) => (
            <Link key={f.to} to={f.to} className="card click feature" style={{ color: 'inherit' }}>
              <div className={`icon-bubble ${f.tone}`}>
                <Icon name={f.icon} />
              </div>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </Link>
          ))}
        </div>
      </section>

      {creating && <ProfileForm firstProfile onClose={() => setCreating(false)} onSaved={(p) => setActiveId(p.id)} />}
    </>
  )
}
