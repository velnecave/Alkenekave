-- Tabla para tus notas, progreso, palabras, shiurim…
create table if not exists public.docs (
  user_id uuid not null default auth.uid(),
  id text not null,
  data jsonb,
  updated bigint not null,
  deleted boolean default false,
  primary key (user_id, id)
);
alter table public.docs enable row level security;
create policy "solo mis datos" on public.docs for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Carpeta privada para grabaciones y archivos
insert into storage.buckets (id, name, public) values ('blobs','blobs', false) on conflict do nothing;
create policy "mis archivos leer" on storage.objects for select using (bucket_id = 'blobs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "mis archivos subir" on storage.objects for insert with check (bucket_id = 'blobs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "mis archivos cambiar" on storage.objects for update using (bucket_id = 'blobs' and (storage.foldername(name))[1] = auth.uid()::text);
