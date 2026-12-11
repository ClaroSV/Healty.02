-- =====================================================================
-- Healty · esquema de base de datos (Supabase / PostgreSQL)
--
-- Cómo usarlo: Supabase → tu proyecto → SQL Editor → pega todo → Run.
-- Se puede volver a ejecutar sin romper nada.
--
-- Seguridad: cada fila tiene owner_id = el usuario que inició sesión
-- (auth.uid()). Las reglas RLS solo dejan leer y escribir lo propio.
-- Los nombres de tablas y columnas son los mismos de src/lib/types.ts.
-- =====================================================================

create table if not exists public.profiles (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  full_name    text not null,
  birth_date   date not null,
  relationship text not null check (relationship in ('self', 'child', 'parent', 'partner', 'sibling', 'other')),
  blood_type   text,
  weight_kg    numeric(5, 1),
  height_cm    numeric(5, 1),
  notes        text,
  created_at   timestamptz not null default now()
);

create table if not exists public.conditions (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  profile_id  uuid not null references public.profiles (id) on delete cascade,
  kind        text not null check (kind in ('allergy', 'disease', 'device', 'procedure', 'precaution')),
  name        text not null,
  status      text not null check (status in ('active', 'controlled', 'remission', 'resolved')),
  importance  text not null check (importance in ('low', 'medium', 'high')),
  notes       text,
  created_at  timestamptz not null default now()
);

create table if not exists public.emergency_contacts (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  profile_id   uuid not null references public.profiles (id) on delete cascade,
  name         text not null,
  relationship text,
  phone        text not null,
  created_at   timestamptz not null default now()
);

-- Recetas y documentos leídos (va antes de medications por la referencia).
create table if not exists public.documents (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  profile_id   uuid not null references public.profiles (id) on delete cascade,
  kind         text not null check (kind in ('prescription', 'medication_box', 'lab_result', 'other')),
  title        text not null,
  doctor       text,
  specialty    text,
  issued_date  date,
  diagnosis    text,
  summary      text,
  notes        text,
  image        text,   -- ruta en Storage (bucket "documents") o vista previa
  extracted    jsonb,  -- lo que devolvió la lectura con IA, tal cual
  created_at   timestamptz not null default now()
);

create table if not exists public.medications (
  id                  uuid primary key default gen_random_uuid(),
  owner_id            uuid not null default auth.uid() references auth.users (id) on delete cascade,
  profile_id          uuid not null references public.profiles (id) on delete cascade,
  name                text not null,
  dose                text,
  times_per_day       int not null check (times_per_day between 1 and 4),
  start_time          time not null,
  start_date          date not null,
  end_date            date,
  notes               text,
  source_document_id  uuid references public.documents (id) on delete set null,
  created_at          timestamptz not null default now()
);

create table if not exists public.vaccinations (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  profile_id    uuid not null references public.profiles (id) on delete cascade,
  vaccine       text not null,
  dose          text not null,
  applied_date  date not null,
  next_date     date,
  place         text,
  created_at    timestamptz not null default now()
);

create table if not exists public.appointments (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  profile_id  uuid not null references public.profiles (id) on delete cascade,
  title       text not null,
  doctor      text,
  place       text,
  date        date not null,
  time        time not null,
  notes       text,
  created_at  timestamptz not null default now()
);

-- Índices y reglas RLS iguales para todas las tablas.
do $$
declare
  t text;
begin
  foreach t in array array['profiles', 'conditions', 'emergency_contacts', 'documents', 'medications', 'vaccinations', 'appointments']
  loop
    execute format('create index if not exists %I on public.%I (owner_id)', t || '_owner_idx', t);
    if t <> 'profiles' then
      execute format('create index if not exists %I on public.%I (profile_id)', t || '_profile_idx', t);
    end if;
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "dueño administra" on public.%I', t);
    execute format(
      'create policy "dueño administra" on public.%I for all to authenticated
         using (owner_id = auth.uid()) with check (owner_id = auth.uid())', t);
  end loop;
end $$;

-- Storage: fotos de recetas, privadas, en carpetas <user id>/...
insert into storage.buckets (id, name, public)
values ('documents', 'documents', false)
on conflict (id) do nothing;

drop policy if exists "dueño administra sus archivos" on storage.objects;
create policy "dueño administra sus archivos" on storage.objects
  for all to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);
