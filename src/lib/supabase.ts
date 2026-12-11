// Cliente de Supabase. Se configura con variables de entorno de Vite
// (archivo .env en local, o Settings → Environment Variables en Vercel):
//   VITE_SUPABASE_URL=https://<proyecto>.supabase.co
//   VITE_SUPABASE_ANON_KEY=<anon / publishable key>

import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabase: SupabaseClient | null = url && anonKey ? createClient(url, anonKey) : null

export const supabaseReady = supabase !== null

let sessionPromise: Promise<void> | null = null

/**
 * Asegura que haya una sesión. Si la persona no ha iniciado sesión, se le crea
 * una cuenta anónima: sus datos quedan privados (RLS) sin pedirle registro.
 * Requiere activar "Allow anonymous sign-ins" en Supabase → Authentication.
 */
export function ensureSession(): Promise<void> {
  if (!supabase) return Promise.resolve()
  sessionPromise ??= (async () => {
    const { data } = await supabase.auth.getSession()
    if (data.session) return
    const { error } = await supabase.auth.signInAnonymously()
    if (error) {
      sessionPromise = null
      throw new Error(
        error.message.toLowerCase().includes('anonymous')
          ? 'Activa "Allow anonymous sign-ins" en Supabase → Authentication → Sign In / Providers.'
          : `No se pudo iniciar sesión: ${error.message}`,
      )
    }
  })()
  return sessionPromise
}
