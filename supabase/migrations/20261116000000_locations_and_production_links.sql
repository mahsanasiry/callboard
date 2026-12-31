-- Locations get a last-changed time; productions can be linked to the
-- locations and equipment they use, and created together with their links.

alter table public.locations add column updated_at timestamptz not null default now();
create trigger locations_updated_at before update on public.locations
  for each row execute function public.set_updated_at();
create index locations_list_idx on public.locations (organization_id, deleted_at, name);

create table public.production_locations (
  organization_id uuid not null,
  production_id uuid not null,
  location_id uuid not null,
  primary key (production_id, location_id),
  foreign key (production_id, organization_id) references public.productions (id, organization_id) on delete cascade,
  foreign key (location_id, organization_id) references public.locations (id, organization_id) on delete cascade
);

create table public.production_equipment (
  organization_id uuid not null,
  production_id uuid not null,
  equipment_item_id uuid not null,
  primary key (production_id, equipment_item_id),
  foreign key (production_id, organization_id) references public.productions (id, organization_id) on delete cascade,
  foreign key (equipment_item_id, organization_id) references public.equipment_items (id, organization_id) on delete cascade
);

alter table public.production_locations enable row level security;
alter table public.production_equipment enable row level security;

create policy production_locations_select on public.production_locations for select to authenticated
  using (authz.can_read_production(organization_id, production_id));
create policy production_locations_write on public.production_locations for all to authenticated
  using (authz.can_manage(organization_id)) with check (authz.can_manage(organization_id));

create policy production_equipment_select on public.production_equipment for select to authenticated
  using (authz.can_read_production(organization_id, production_id));
create policy production_equipment_write on public.production_equipment for all to authenticated
  using (authz.can_manage(organization_id)) with check (authz.can_manage(organization_id));

grant select, insert, update, delete on public.production_locations, public.production_equipment to authenticated;

-- Runs with the caller's rights, so row level security decides who may create
-- a production. Everything is one transaction: if any link is refused, no
-- production is left half-made.
create function public.create_production(
  p_organization uuid,
  p_name text,
  p_description text,
  p_status public.production_status,
  p_starts_on date,
  p_ends_on date,
  p_location_ids uuid[],
  p_crew_ids uuid[],
  p_equipment_ids uuid[]
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  new_id uuid;
begin
  insert into public.productions (organization_id, name, description, status, starts_on, ends_on, created_by)
  values (p_organization, p_name, p_description, p_status, p_starts_on, p_ends_on, auth.uid())
  returning id into new_id;

  insert into public.production_locations (organization_id, production_id, location_id)
  select p_organization, new_id, unnest(p_location_ids);

  insert into public.production_crew (organization_id, production_id, crew_member_id)
  select p_organization, new_id, unnest(p_crew_ids);

  insert into public.production_equipment (organization_id, production_id, equipment_item_id)
  select p_organization, new_id, unnest(p_equipment_ids);

  return new_id;
end;
$$;

revoke all on function public.create_production(uuid, text, text, public.production_status, date, date, uuid[], uuid[], uuid[]) from public;
grant execute on function public.create_production(uuid, text, text, public.production_status, date, date, uuid[], uuid[], uuid[]) to authenticated;
