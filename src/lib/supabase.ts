// Cliente de Supabase. Se configura con variables de entorno de Vite
// (archivo .env en local, o Settings → Environment Variables en Vercel):
//   VITE_SUPABASE_URL=https://<proyecto>.supabase.co
//   VITE_SUPABASE_ANON_KEY=<anon / publishable key>

import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabase: SupabaseClient | null = url && anonKey ? createClient(url, anonKey) : null

export const supabaseReady = supabase !== null
