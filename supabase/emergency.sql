-- Healty · tarjeta de emergencia (NFC)
-- Correr en Supabase → SQL Editor después de schema.sql. Se puede correr varias veces.
--
-- La etiqueta NFC guarda un enlace /emergencia/<id del perfil>. Quien la toca
-- (un paramédico) no tiene sesión, así que no puede leer las tablas: RLS lo
-- impide. En su lugar llama a emergency_card(), que corre con permisos del
-- dueño de la base y devuelve SOLO lo que el usuario decidió mostrar, y solo si
-- la tarjeta está activada.

alter table public.profiles add column if not exists emergency jsonb;

create or replace function public.emergency_card(p_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with p as (
    select *,
      coalesce(emergency -> 'show', '{}'::jsonb) as show
    from public.profiles
    where id = p_id
      and coalesce((emergency ->> 'enabled')::boolean, false)
  )
  select jsonb_build_object(
    -- Siempre: lo primordial para atender a la persona.
    'full_name',         p.full_name,
    'birth_date',        p.birth_date,
    'blood_type',        p.blood_type,
    'transfusion',       p.emergency ->> 'transfusion',
    'transfusion_notes', p.emergency ->> 'transfusion_notes',
    'instructions',      p.emergency ->> 'instructions',

    -- Opcional: lo que el usuario eligió mostrar.
    'weight_kg',   case when (p.show ->> 'body')::boolean        then p.weight_kg end,
    'height_cm',   case when (p.show ->> 'body')::boolean        then p.height_cm end,
    'notes',       case when (p.show ->> 'notes')::boolean       then p.notes end,
    'religion',    case when (p.show ->> 'religion')::boolean    then p.emergency ->> 'religion' end,
    'insurance',   case when (p.show ->> 'insurance')::boolean   then p.emergency ->> 'insurance' end,
    'organ_donor', case when (p.show ->> 'organ_donor')::boolean then p.emergency ->> 'organ_donor' end,

    'allergies', coalesce((
      select jsonb_agg(jsonb_build_object('name', c.name, 'notes', c.notes, 'importance', c.importance)
                       order by array_position(array['high', 'medium', 'low'], c.importance))
      from public.conditions c
      where c.profile_id = p.id and c.kind = 'allergy' and c.status <> 'resolved'
    ), '[]'::jsonb),

    'conditions', coalesce((
      select jsonb_agg(jsonb_build_object('name', c.name, 'kind', c.kind, 'status', c.status,
                                          'notes', c.notes, 'importance', c.importance)
                       order by array_position(array['high', 'medium', 'low'], c.importance))
      from public.conditions c
      where c.profile_id = p.id and c.kind <> 'allergy' and c.status <> 'resolved'
    ), '[]'::jsonb),

    'medications', case when (p.show ->> 'medications')::boolean then coalesce((
      select jsonb_agg(jsonb_build_object('name', m.name, 'dose', m.dose,
                                          'times_per_day', m.times_per_day, 'notes', m.notes)
                       order by m.name)
      from public.medications m
      where m.profile_id = p.id and m.start_date <= current_date
        and (m.end_date is null or m.end_date >= current_date)
    ), '[]'::jsonb) end,

    'contacts', coalesce((
      select jsonb_agg(jsonb_build_object('name', e.name, 'relationship', e.relationship, 'phone', e.phone)
                       order by e.created_at)
      from public.emergency_contacts e
      where e.profile_id = p.id
    ), '[]'::jsonb)
  )
  from p
$$;

revoke all on function public.emergency_card(uuid) from public;
grant execute on function public.emergency_card(uuid) to anon, authenticated;
