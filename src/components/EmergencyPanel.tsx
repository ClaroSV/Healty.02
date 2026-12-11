// Tarjeta de emergencia dentro de "Mi salud": resumen, configuración (qué ve el
// paramédico) y prueba del toque NFC.

import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from './Icon'
import { Choices, Field, Sheet, orNull } from './ui'
import { defaultEmergency, emergencyUrl, nfcSupported, saveEmergency, writeNfcTag } from '../lib/emergency'
import {
  EMERGENCY_SHOW_LABEL,
  TRANSFUSION_LABEL,
  type EmergencyInfo,
  type EmergencyShow,
  type OrganDonor,
  type Profile,
  type TransfusionChoice,
} from '../lib/types'
import '../emergency.css'

const RELIGIONS = ['Católica', 'Evangélica', 'Testigo de Jehová', 'Adventista', 'Mormona', 'Judía', 'Musulmana', 'Ninguna']

export function EmergencyPanel({ profile, allergies, conditions, contacts }: { profile: Profile; allergies: number; conditions: number; contacts: number }) {
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [tapping, setTapping] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const e = profile.emergency
  const url = emergencyUrl(profile.id)
  const first = profile.full_name.split(' ')[0]

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 2600)
    return () => clearTimeout(t)
  }, [toast])

  function simulateTap() {
    setTapping(true)
    setTimeout(() => navigate(`/emergencia/${profile.id}`, { state: { preview: true } }), 1600)
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url)
      setToast('Enlace copiado')
    } catch {
      setToast(url)
    }
  }

  async function writeTag() {
    setToast('Acerca la etiqueta NFC a la parte trasera del celular…')
    try {
      await writeNfcTag(url)
      setToast('¡Etiqueta grabada! Tócala con cualquier celular para probarla.')
    } catch {
      setToast('No se pudo grabar la etiqueta. Inténtalo otra vez.')
    }
  }

  const shown = e
    ? (Object.keys(EMERGENCY_SHOW_LABEL) as (keyof EmergencyShow)[]).filter((k) => e.show[k]).map((k) => EMERGENCY_SHOW_LABEL[k].toLowerCase())
    : []

  return (
    <section className="section">
      <div className={`card sos-panel ${e?.enabled ? 'on' : ''}`}>
        <div className="row top">
          <div className="sos-panel-icon">
            <Icon name="nfc" size={26} />
          </div>
          <div className="grow">
            <div className="row between top">
              <div className="item-title" style={{ fontSize: 18 }}>Tarjeta de emergencia</div>
              {e && (
                <span className={`chip ${e.enabled ? 'teal' : ''}`}>
                  <span className={`sos-dot ${e.enabled ? 'on' : ''}`} /> {e.enabled ? 'Activa' : 'Apagada'}
                </span>
              )}
            </div>
            <div className="item-sub">
              {!e
                ? `Al tocar la etiqueta NFC de ${profile.relationship === 'self' ? 'tu' : 'su'} llavero o celular, un paramédico ve al instante lo necesario para atender${profile.relationship === 'self' ? 'te' : ` a ${first}`}.`
                : e.enabled
                  ? 'Quien toque la etiqueta ve esta información sin iniciar sesión.'
                  : 'La etiqueta no muestra ningún dato mientras esté apagada.'}
            </div>
          </div>
        </div>

        {e && (
          <div className="sos-summary">
            <SummaryItem icon="drop" label="Transfusión" warn={e.transfusion === 'refuses'}>
              {e.transfusion ? TRANSFUSION_LABEL[e.transfusion] : 'Sin indicar'}
            </SummaryItem>
            <SummaryItem icon="alert" label="Alergias">{allergies || 'Ninguna'}</SummaryItem>
            <SummaryItem icon="heart" label="Padecimientos">{conditions || 'Ninguno'}</SummaryItem>
            <SummaryItem icon="phone" label="Contactos" warn={contacts === 0}>
              {contacts || 'Falta agregar'}
            </SummaryItem>
          </div>
        )}
        {e && (
          <p className="faint" style={{ marginTop: 12, lineHeight: 1.5 }}>
            Siempre visible: nombre, edad, tipo de sangre, alergias, padecimientos, transfusión, indicaciones y contactos.
            {shown.length > 0 && <> También: {shown.join(', ')}.</>}
          </p>
        )}

        <div className="sos-actions">
          {e ? (
            <>
              <button className="btn" onClick={simulateTap} disabled={!e.enabled}>
                <Icon name="nfc" size={18} /> Simular toque NFC
              </button>
              <button className="btn ghost" onClick={() => setEditing(true)}>
                <Icon name="edit" size={17} /> Configurar
              </button>
              <button className="btn ghost" onClick={copyLink} disabled={!e.enabled}>
                <Icon name="external" size={17} /> Copiar enlace
              </button>
              {nfcSupported && (
                <button className="btn ghost" onClick={writeTag} disabled={!e.enabled}>
                  <Icon name="nfc" size={17} /> Grabar etiqueta
                </button>
              )}
            </>
          ) : (
            <button className="btn" onClick={() => setEditing(true)}>
              <Icon name="shield" size={18} /> Configurar tarjeta
            </button>
          )}
        </div>
      </div>

      {toast && (
        <div className="sos-toast" role="status">
          {toast}
        </div>
      )}
      {editing && <EmergencyForm profile={profile} onClose={() => setEditing(false)} />}
      {tapping && <NfcTap name={first} />}
    </section>
  )
}

function SummaryItem({ icon, label, warn, children }: { icon: 'drop' | 'alert' | 'heart' | 'phone'; label: string; warn?: boolean; children: ReactNode }) {
  return (
    <div className={`sos-summary-item ${warn ? 'warn' : ''}`}>
      <Icon name={icon} size={15} />
      <div>
        <span>{label}</span>
        <b>{children}</b>
      </div>
    </div>
  )
}

/** Animación de "acercar el celular a la etiqueta" antes de abrir la tarjeta. */
function NfcTap({ name }: { name: string }) {
  return (
    <div className="nfc-tap" role="status">
      <div className="nfc-tap-art">
        <span className="ring" />
        <span className="ring r2" />
        <span className="ring r3" />
        <div className="nfc-tap-tag">
          <Icon name="nfc" size={30} />
        </div>
      </div>
      <strong>Leyendo etiqueta NFC…</strong>
      <span>Abriendo la tarjeta de emergencia de {name}</span>
    </div>
  )
}

function Switch({ on, onChange, label, ariaLabel }: { on: boolean; onChange: (v: boolean) => void; label: string; ariaLabel?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={ariaLabel}
      className={`sos-switch ${on ? 'on' : ''}`}
      onClick={() => onChange(!on)}
    >
      <span className="track">
        <span className="thumb" />
      </span>
      {label}
    </button>
  )
}

function EmergencyForm({ profile, onClose }: { profile: Profile; onClose: () => void }) {
  const [info, setInfo] = useState<EmergencyInfo>(() => {
    const base = defaultEmergency()
    return profile.emergency ? { ...base, ...profile.emergency, show: { ...base.show, ...profile.emergency.show } } : base
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const set = <K extends keyof EmergencyInfo>(key: K, value: EmergencyInfo[K]) => setInfo((i) => ({ ...i, [key]: value }))
  const show = (key: keyof EmergencyShow, value: boolean) => setInfo((i) => ({ ...i, show: { ...i.show, [key]: value } }))

  async function submit(ev: FormEvent) {
    ev.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await saveEmergency(profile, {
        ...info,
        religion: orNull(info.religion ?? ''),
        transfusion_notes: orNull(info.transfusion_notes ?? ''),
        insurance: orNull(info.insurance ?? ''),
        instructions: orNull(info.instructions ?? ''),
      })
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar.')
      setSaving(false)
    }
  }

  return (
    <Sheet title="Tarjeta de emergencia" onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <div className={`sos-enable ${info.enabled ? 'on' : ''}`}>
          <div className="grow">
            <b>{info.enabled ? 'Tarjeta activa' : 'Tarjeta apagada'}</b>
            <span>{info.enabled ? 'Quien toque la etiqueta verá la información.' : 'La etiqueta no mostrará ningún dato.'}</span>
          </div>
          <Switch on={info.enabled} onChange={(v) => set('enabled', v)} label="" ariaLabel="Tarjeta activa" />
        </div>

        <div className="sos-form-group">
          <h3>Transfusión de sangre</h3>
          <Choices<TransfusionChoice | ''>
            value={info.transfusion ?? ''}
            onChange={(v) => set('transfusion', v === '' ? null : v)}
            options={[
              { value: 'accepts', label: 'Acepto' },
              { value: 'refuses', label: 'No acepto' },
              { value: 'ask', label: 'Consultar a mi familia' },
              { value: '', label: 'No indicar' },
            ]}
          />
          {info.transfusion && (
            <Field label="Detalle (opcional)" hint={info.transfusion === 'refuses' ? 'Se muestra en rojo, arriba de todo.' : undefined}>
              <input
                value={info.transfusion_notes ?? ''}
                onChange={(ev) => set('transfusion_notes', ev.target.value)}
                placeholder={info.transfusion === 'refuses' ? 'Ej. Acepto expansores de volumen y albúmina' : 'Ej. Solo con autorización de mi esposo'}
              />
            </Field>
          )}
        </div>

        <Field label="Indicaciones para el paramédico" hint="Siempre visible. Lo que deben saber o hacer al atenderte.">
          <textarea
            value={info.instructions ?? ''}
            onChange={(ev) => set('instructions', ev.target.value)}
            placeholder="Ej. Soy diabético tipo 1: si estoy desorientado, revisen mi glucosa. Llevo insulina en la mochila."
          />
        </Field>

        <div className="sos-form-group">
          <h3>Datos opcionales</h3>
          <p className="faint">Activa “Visible” solo en lo que quieras que vea el paramédico.</p>

          <div className="sos-opt">
            <Field label="Religión">
              <input list="sos-religions" value={info.religion ?? ''} onChange={(ev) => set('religion', ev.target.value)} placeholder="Ej. Católica" />
            </Field>
            <Switch on={info.show.religion} onChange={(v) => show('religion', v)} label="Visible" />
          </div>
          <datalist id="sos-religions">
            {RELIGIONS.map((r) => (
              <option key={r} value={r} />
            ))}
          </datalist>

          <div className="sos-opt">
            <Field label="Seguro médico">
              <input value={info.insurance ?? ''} onChange={(ev) => set('insurance', ev.target.value)} placeholder="Ej. ISSS 123456789" />
            </Field>
            <Switch on={info.show.insurance} onChange={(v) => show('insurance', v)} label="Visible" />
          </div>

          <div className="sos-opt">
            <Field label="Donante de órganos">
              <Choices<OrganDonor | ''>
                value={info.organ_donor ?? ''}
                onChange={(v) => set('organ_donor', v === '' ? null : v)}
                options={[
                  { value: 'yes', label: 'Sí' },
                  { value: 'no', label: 'No' },
                  { value: '', label: 'No indicar' },
                ]}
              />
            </Field>
            <Switch on={info.show.organ_donor} onChange={(v) => show('organ_donor', v)} label="Visible" />
          </div>

          <div className="sos-also">
            <span>También mostrar</span>
            <Switch on={info.show.medications} onChange={(v) => show('medications', v)} label="Medicamentos que toma" />
            <Switch on={info.show.body} onChange={(v) => show('body', v)} label="Peso y estatura" />
            <Switch on={info.show.notes} onChange={(v) => show('notes', v)} label="Notas del perfil" />
          </div>
        </div>

        {error && (
          <div className="notice coral">
            <Icon name="alert" />
            <div>{error}</div>
          </div>
        )}

        <div className="form-actions">
          <span className="spacer" />
          <button type="button" className="btn ghost" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn" disabled={saving}>
            {saving ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </form>
    </Sheet>
  )
}
