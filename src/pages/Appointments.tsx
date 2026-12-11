// Recordatorio de citas médicas: próximas citas, avisos y enlace a Google Calendar.

import { useState, type FormEvent } from 'react'
import { Icon } from '../components/Icon'
import { NeedProfile } from '../components/NeedProfile'
import { Avatar, DeleteButton, Empty, Field, Sheet, orNull } from '../components/ui'
import { useProfileCtx } from '../lib/profile-context'
import { deleteRecord, saveRecord, useRecords } from '../lib/store'
import { appointmentDate, formatLongDate, formatTime, googleCalendarUrl, isMinor, relativeDay, todayISO, toDate } from '../lib/dates'
import { enableNotifications, notificationsEnabled, notificationsSupported } from '../lib/reminders'
import type { Appointment, Profile } from '../lib/types'

export function AppointmentsPage() {
  const { profiles, active } = useProfileCtx()
  const [who, setWho] = useState<'all' | string>('all')
  const ids = who === 'all' ? profiles.map((p) => p.id) : [who]
  const { data: appointments } = useRecords('appointments', ids)
  const [editing, setEditing] = useState<Appointment | 'new' | null>(null)
  const [notif, setNotif] = useState(notificationsEnabled())

  if (profiles.length === 0) return <NeedProfile />

  const now = Date.now()
  const upcoming = appointments
    .filter((a) => appointmentDate(a).getTime() >= now - 60 * 60 * 1000)
    .sort((a, b) => appointmentDate(a).getTime() - appointmentDate(b).getTime())
  const past = appointments
    .filter((a) => appointmentDate(a).getTime() < now - 60 * 60 * 1000)
    .sort((a, b) => appointmentDate(b).getTime() - appointmentDate(a).getTime())
  const byId = new Map(profiles.map((p) => [p.id, p]))

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">
            <Icon name="calendar" size={14} /> Citas médicas
          </div>
          <h1>Recordatorio de citas</h1>
          <p>Todas las citas de tu familia en una línea de tiempo. Activa los avisos o agrégalas a tu calendario.</p>
        </div>
        <button className="btn" onClick={() => setEditing('new')}>
          <Icon name="plus" size={18} /> Nueva cita
        </button>
      </div>

      {notificationsSupported() && !notif && (
        <div className="notice teal" style={{ marginBottom: 18, alignItems: 'center' }}>
          <Icon name="bell" />
          <div className="grow">Recibe un aviso un día antes y una hora antes de cada cita.</div>
          <button className="btn small" onClick={async () => setNotif(await enableNotifications())}>
            Activar avisos
          </button>
        </div>
      )}

      {profiles.length > 1 && (
        <div className="profile-switch">
          <button className={`profile-pill add ${who === 'all' ? 'on' : ''}`} style={{ borderStyle: 'solid' }} onClick={() => setWho('all')}>
            Toda la familia
          </button>
          {profiles.map((p) => (
            <button key={p.id} className={`profile-pill ${who === p.id ? 'on' : ''}`} onClick={() => setWho(p.id)}>
              <Avatar name={p.full_name} kid={isMinor(p.birth_date)} />
              {p.relationship === 'self' ? 'Yo' : p.full_name.split(' ')[0]}
            </button>
          ))}
        </div>
      )}

      <section className="section" style={{ marginTop: 0 }}>
        <div className="section-title">
          Próximas <span>{upcoming.length}</span>
        </div>
        {upcoming.length === 0 ? (
          <Empty
            icon="calendar"
            title="No hay citas próximas"
            text="Agrega la fecha de tu próxima consulta, control o examen y te la recordamos."
            action={
              <button className="btn" onClick={() => setEditing('new')}>
                <Icon name="plus" size={18} /> Nueva cita
              </button>
            }
          />
        ) : (
          <div className="timeline">
            {upcoming.map((a) => (
              <AppointmentCard key={a.id} appt={a} profile={byId.get(a.profile_id)} onClick={() => setEditing(a)} />
            ))}
          </div>
        )}
      </section>

      {past.length > 0 && (
        <section className="section">
          <div className="section-title">
            Anteriores <span>{past.length}</span>
          </div>
          <div className="timeline" style={{ opacity: 0.7 }}>
            {past.map((a) => (
              <AppointmentCard key={a.id} appt={a} profile={byId.get(a.profile_id)} onClick={() => setEditing(a)} />
            ))}
          </div>
        </section>
      )}

      {editing && (
        <AppointmentForm
          profiles={profiles}
          defaultProfileId={who !== 'all' ? who : (active?.id ?? profiles[0].id)}
          appt={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}

export function AppointmentCard({ appt, profile, onClick }: { appt: Appointment; profile?: Profile; onClick?: () => void }) {
  const d = toDate(appt.date)
  const isToday = appt.date === todayISO()
  const isFuture = appointmentDate(appt).getTime() > Date.now()
  return (
    <div className={`card tight ${onClick ? 'click' : ''}`} onClick={onClick}>
      <div className="row top">
        <div className={`date-block ${isToday ? 'today' : ''}`}>
          <span>{d.toLocaleDateString('es', { month: 'short' }).replace('.', '')}</span>
          <b>{d.getDate()}</b>
        </div>
        <div className="grow">
          <div className="row between top">
            <div className="item-title">{appt.title}</div>
            <span className={`chip ${isToday ? 'teal' : isFuture ? 'amber' : ''}`}>{relativeDay(appt.date)}</span>
          </div>
          <div className="item-sub">
            {formatLongDate(appt.date)} · {formatTime(appt.time)}
          </div>
          <div className="chips" style={{ marginTop: 8 }}>
            {profile && <span className="chip">{profile.relationship === 'self' ? 'Yo' : profile.full_name}</span>}
            {appt.doctor && (
              <span className="chip">
                <Icon name="doctor" size={12} /> {appt.doctor}
              </span>
            )}
            {appt.place && (
              <span className="chip">
                <Icon name="pin" size={12} /> {appt.place}
              </span>
            )}
          </div>
          {isFuture && profile && (
            <a
              className="btn ghost small"
              style={{ marginTop: 12 }}
              href={googleCalendarUrl(appt, profile.full_name)}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
            >
              <Icon name="external" size={14} /> Agregar a Google Calendar
            </a>
          )}
        </div>
      </div>
    </div>
  )
}

function AppointmentForm({
  profiles,
  defaultProfileId,
  appt,
  onClose,
}: {
  profiles: Profile[]
  defaultProfileId: string
  appt?: Appointment
  onClose: () => void
}) {
  const [profileId, setProfileId] = useState(appt?.profile_id ?? defaultProfileId)
  const [title, setTitle] = useState(appt?.title ?? '')
  const [doctor, setDoctor] = useState(appt?.doctor ?? '')
  const [place, setPlace] = useState(appt?.place ?? '')
  const [date, setDate] = useState(appt?.date ?? todayISO())
  const [time, setTime] = useState(appt?.time ?? '09:00')
  const [notes, setNotes] = useState(appt?.notes ?? '')

  async function submit(e: FormEvent) {
    e.preventDefault()
    await saveRecord(
      'appointments',
      { profile_id: profileId, title: title.trim(), doctor: orNull(doctor), place: orNull(place), date, time, notes: orNull(notes) },
      appt?.id,
    )
    onClose()
  }

  return (
    <Sheet title={appt ? 'Editar cita' : 'Nueva cita'} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        {profiles.length > 1 && (
          <Field label="¿Para quién es la cita?">
            <select value={profileId} onChange={(e) => setProfileId(e.target.value)}>
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name}
                  {p.relationship === 'self' ? ' (yo)' : ''}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Motivo o especialidad">
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ej. Control pediátrico" autoFocus />
        </Field>
        <div className="form-row">
          <Field label="Fecha">
            <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Hora">
            <input type="time" required value={time} onChange={(e) => setTime(e.target.value)} />
          </Field>
        </div>
        <div className="form-row">
          <Field label="Médico">
            <input value={doctor} onChange={(e) => setDoctor(e.target.value)} placeholder="Opcional" />
          </Field>
          <Field label="Lugar">
            <input value={place} onChange={(e) => setPlace(e.target.value)} placeholder="Clínica, hospital..." />
          </Field>
        </div>
        <Field label="Notas">
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ej. Llevar exámenes de sangre, ir en ayunas" />
        </Field>
        <div className="form-actions">
          {appt && (
            <DeleteButton
              onConfirm={async () => {
                await deleteRecord('appointments', appt.id)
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
