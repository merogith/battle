-- Reserve a seat once even when the browser has to retry the initial request.
-- The browser supplies a random 192-bit bearer and holds it for this attempt.
-- Migration 006 already keeps the bearer column out of public reads and Realtime.
create or replace function public.try_join_pvp_room_v2(
  p_room_id uuid,
  p_guest_name text,
  p_guest_token text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  cur jsonb;
  reserved_token text;
  new_data jsonb;
  guest_name text;
begin
  if p_guest_token is null or p_guest_token !~ '^[a-f0-9]{48}$' then
    return jsonb_build_object('ok', false, 'error', 'bad_token');
  end if;

  select data, guest_token
    into cur, reserved_token
    from public.pvp_rooms
    where id = p_room_id
    for update;

  if cur is null then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  if jsonb_typeof(cur->'p1_departure') = 'object' or jsonb_typeof(cur->'p2_departure') = 'object' then
    return jsonb_build_object('ok', false, 'error', 'closed');
  end if;
  if reserved_token = p_guest_token and cur->'guest_joined' = 'true'::jsonb then
    return jsonb_build_object('ok', true, 'data', cur - 'host_token' - 'guest_token', 'guest_token', p_guest_token);
  end if;
  if reserved_token is not null or cur->'guest_joined' = 'true'::jsonb then
    return jsonb_build_object('ok', false, 'error', 'full');
  end if;
  if cur->>'phase' is distinct from 'draft' then
    return jsonb_build_object('ok', false, 'error', 'closed');
  end if;

  guest_name := coalesce(nullif(left(trim(coalesce(p_guest_name, '')), 24), ''), 'Guest');
  new_data := (cur - 'host_token' - 'guest_token') || jsonb_build_object(
    'guest_joined', true,
    'guest_display_name', guest_name,
    'seq', coalesce((cur->>'seq')::int, 0) + 1
  );

  update public.pvp_rooms
    set data = new_data, guest_token = p_guest_token, updated_at = now()
    where id = p_room_id;

  return jsonb_build_object('ok', true, 'data', new_data, 'guest_token', p_guest_token);
end;
$$;

revoke all on function public.try_join_pvp_room_v2(uuid, text, text) from public;
grant execute on function public.try_join_pvp_room_v2(uuid, text, text) to anon, authenticated;
