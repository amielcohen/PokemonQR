-- One profile per Supabase user. Created automatically on first sign-in.
-- Clients read their own profile; all writes go through update_profile().

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (display_name is null or char_length(btrim(display_name)) between 2 and 24),
  language text not null default 'en' check (language in ('en', 'he')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "read own profile" on public.profiles
  for select to authenticated using (user_id = auth.uid());
-- No insert/update/delete policies: clients cannot write this table directly.

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.update_profile(p_display_name text default null, p_language text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if p_display_name is not null and char_length(btrim(p_display_name)) not between 2 and 24 then
    raise exception 'invalid_display_name' using errcode = '22023';
  end if;
  if p_language is not null and p_language not in ('en', 'he') then
    raise exception 'invalid_language' using errcode = '22023';
  end if;

  insert into public.profiles (user_id) values (v_uid) on conflict do nothing;
  update public.profiles
     set display_name = coalesce(btrim(p_display_name), display_name),
         language = coalesce(p_language, language),
         updated_at = now()
   where user_id = v_uid;
end;
$$;

revoke all on function public.update_profile(text, text) from public, anon;
grant execute on function public.update_profile(text, text) to authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
