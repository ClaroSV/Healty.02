// Página pública de emergencia: se abre al tocar la etiqueta NFC de un perfil
// (o al escanear su enlace). Pensada para un paramédico con prisa: lo vital
// arriba, letra grande, alto contraste y llamar a la familia con un toque.

import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { Icon, type IconName } from '../components/Icon'
import { loadEmergencyCard } from '../lib/emergency'
import { ageLabel, formatDate } from '../lib/dates'
import { CONDITION_KIND_LABEL, CONDITION_STATUS_LABEL, TRANSFUSION_LABEL, type EmergencyCard } from '../lib/types'
import '../emergency.css'

type State = { status: 'loading' } | { status: 'missing' } | { status: 'error'; message: string } | { status: 'ok'; card: EmergencyCard }

export function EmergencyPage() {
  const { id = '' } = useParams()
  const preview = Boolean((useLocation().state as { preview?: boolean } | null)?.preview)
  const [state, setState] = useState<State>({ status: 'loading' })
  const [readAt] = useState(() => new Date())

  useEffect(() => {
    let alive = true
    loadEmergencyCard(id)
      .then((card) => alive && setState(card ? { status: 'ok', card } : { status: 'missing' }))
      .catch((e: unknown) => alive && setState({ status: 'error', message: e instanceof Error ? e.message : 'Error' }))
    return () => {
      alive = false
    }
  }, [id])

  // Barra del navegador en rojo y título claro mientras esta página está abierta.
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]')
    const prevColor = meta?.getAttribute('content')
    const prevTitle = document.title
    meta?.setAttribute('content', '#c62828')
    document.title = state.status === 'ok' ? `Emergencia · ${state.card.full_name}` : 'Emergencia médica · Healty'
    return () => {
      if (prevColor) meta?.setAttribute('content', prevColor)
      document.title = prevTitle
    }
  }, [state])

  return (
    <div className="sos">
      {preview && (
        <div className="sos-preview">
          <span>
            <Icon name="nfc" size={16} /> Vista previa: así lo ve quien toca tu etiqueta
          </span>
          <Link to="/perfil">Volver a Healty</Link>
        </div>
      )}

      <header className="sos-head">
        <div className="sos-cross" aria-hidden="true">
          <Icon name="plus" size={22} stroke={3.2} />
        </div>
        <div>
          <strong>Información médica de emergencia</strong>
          <span>Datos registrados por la persona en Healty</span>
        </div>
      </header>

      {state.status === 'loading' && (
        <div className="sos-state">
          <div className="sos-spinner" />
          Cargando información…
        </div>
      )}
      {state.status === 'missing' && (
        <div className="sos-state">
          <Icon name="shield" size={36} />
          <h2>Tarjeta no disponible</h2>
          <p>Esta tarjeta de emergencia no existe o su dueño la desactivó.</p>
        </div>
      )}
      {state.status === 'error' && (
        <div className="sos-state">
          <Icon name="alert" size={36} />
          <h2>No se pudo cargar</h2>
          <p>{state.message}</p>
          <button className="sos-btn" onClick={() => window.location.reload()}>
            Reintentar
          </button>
        </div>
      )}
      {state.status === 'ok' && <Card card={state.card} readAt={readAt} />}
    </div>
  )
}

function Card({ card, readAt }: { card: EmergencyCard; readAt: Date }) {
  const first = card.contacts[0]
  const refuses = card.transfusion === 'refuses'
  const extras: { label: string; value: string }[] = [
    card.weight_kg != null ? { label: 'Peso', value: `${card.weight_kg} kg` } : null,
    card.height_cm != null ? { label: 'Estatura', value: `${card.height_cm} cm` } : null,
    card.religion ? { label: 'Religión', value: card.religion } : null,
    card.organ_donor ? { label: 'Donante de órganos', value: card.organ_donor === 'yes' ? 'Sí' : 'No' } : null,
    card.insurance ? { label: 'Seguro médico', value: card.insurance } : null,
  ].filter((x): x is { label: string; value: string } => x !== null)

  return (
    <main className="sos-body">
      {/* Identidad */}
      <section className="sos-id">
        <div className="grow">
          <h1>{card.full_name}</h1>
          <p>
            {ageLabel(card.birth_date)} · nació el {formatDate(card.birth_date)}
          </p>
        </div>
        <div className="sos-blood" aria-label={`Tipo de sangre ${card.blood_type ?? 'desconocido'}`}>
          <Icon name="drop" size={18} />
          <b>{card.blood_type ?? '¿?'}</b>
          <span>Sangre</span>
        </div>
      </section>

      {/* Alertas críticas */}
      {refuses && (
        <div className="sos-alert">
          <Icon name="alert" size={26} />
          <div>
            <strong>No acepta transfusiones de sangre</strong>
            {card.transfusion_notes && <p>{card.transfusion_notes}</p>}
          </div>
        </div>
      )}

      {card.instructions && (
        <div className="sos-instructions">
          <h2>Indicaciones para el personal de salud</h2>
          <p>{card.instructions}</p>
        </div>
      )}

      <Block icon="alert" title="Alergias" tone="red">
        {card.allergies.length === 0 ? (
          <p className="sos-none">Sin alergias conocidas registradas.</p>
        ) : (
          <ul className="sos-list">
            {card.allergies.map((a) => (
              <li key={a.name} className={a.importance === 'high' ? 'critical' : ''}>
                <b>{a.name}</b>
                {a.notes && <span>{a.notes}</span>}
              </li>
            ))}
          </ul>
        )}
      </Block>

      <Block icon="heart" title="Padecimientos y condiciones">
        {card.conditions.length === 0 ? (
          <p className="sos-none">Sin padecimientos registrados.</p>
        ) : (
          <ul className="sos-list">
            {card.conditions.map((c) => (
              <li key={c.name} className={c.importance === 'high' ? 'critical' : ''}>
                <b>{c.name}</b>
                <span>
                  {CONDITION_KIND_LABEL[c.kind]} · {CONDITION_STATUS_LABEL[c.status].toLowerCase()}
                  {c.notes ? ` · ${c.notes}` : ''}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Block>

      {!refuses && card.transfusion && (
        <Block icon="drop" title="Transfusiones de sangre">
          <p className="sos-strong">{TRANSFUSION_LABEL[card.transfusion]}</p>
          {card.transfusion_notes && <p className="sos-sub">{card.transfusion_notes}</p>}
        </Block>
      )}

      {card.medications && (
        <Block icon="pill" title="Medicamentos que toma">
          {card.medications.length === 0 ? (
            <p className="sos-none">No toma medicamentos actualmente.</p>
          ) : (
            <ul className="sos-list">
              {card.medications.map((m) => (
                <li key={m.name}>
                  <b>
                    {m.name}
                    {m.dose ? ` · ${m.dose}` : ''}
                  </b>
                  <span>
                    {m.times_per_day} {m.times_per_day === 1 ? 'vez' : 'veces'} al día{m.notes ? ` · ${m.notes}` : ''}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Block>
      )}

      {(extras.length > 0 || card.notes) && (
        <Block icon="user" title="Otros datos">
          {extras.length > 0 && (
            <dl className="sos-kv">
              {extras.map((x) => (
                <div key={x.label}>
                  <dt>{x.label}</dt>
                  <dd>{x.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {card.notes && <p className="sos-sub">{card.notes}</p>}
        </Block>
      )}

      <Block icon="phone" title="Contactos de emergencia">
        {card.contacts.length === 0 ? (
          <p className="sos-none">Sin contactos registrados.</p>
        ) : (
          <ul className="sos-contacts">
            {card.contacts.map((c) => (
              <li key={c.phone + c.name}>
                <div className="grow">
                  <b>{c.name}</b>
                  <span>
                    {c.relationship ? `${c.relationship} · ` : ''}
                    {c.phone}
                  </span>
                </div>
                <a className="sos-call" href={`tel:${c.phone.replace(/[^\d+]/g, '')}`}>
                  <Icon name="phone" size={18} /> Llamar
                </a>
              </li>
            ))}
          </ul>
        )}
      </Block>

      <p className="sos-foot">
        Información proporcionada por la persona, no verificada por un médico.
        <br />
        Consultada el {readAt.toLocaleString('es', { dateStyle: 'long', timeStyle: 'short' })}.
      </p>

      {first && (
        <div className="sos-dock">
          <a className="sos-dock-btn" href={`tel:${first.phone.replace(/[^\d+]/g, '')}`}>
            <Icon name="phone" size={20} />
            Llamar a {first.name.split(' ')[0]}
            {first.relationship ? ` (${first.relationship})` : ''}
          </a>
        </div>
      )}
    </main>
  )
}

function Block({ icon, title, tone, children }: { icon: IconName; title: string; tone?: 'red'; children: ReactNode }) {
  return (
    <section className={`sos-block ${tone ?? ''}`}>
      <h2>
        <Icon name={icon} size={17} /> {title}
      </h2>
      {children}
    </section>
  )
}
